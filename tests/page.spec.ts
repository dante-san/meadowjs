import { type Page, expect, test } from "@playwright/test";
import { GUIDES } from "../playground/guides";

// How the scene behaves as a guest on someone's page
const open = async (page: import("@playwright/test").Page, o: object = {}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`/shot.html?w=600&h=136&o=${encodeURIComponent(JSON.stringify({ ...o, tune: { still: false, quality: "lite", ...(o as { tune?: object }).tune } }))}`);
  await page.waitForSelector("body[data-ready]");
  return errors;
};
// how many pictures are drawn in the next half second
const drawn = (page: import("@playwright/test").Page) =>
  page.evaluate(async () => {
    const proto = WebGL2RenderingContext.prototype;
    const was = proto.clear;
    let n = 0;
    proto.clear = function (...a) {
      n++;
      return was.apply(this, a);
    };
    await new Promise((r) => setTimeout(r, 500));
    proto.clear = was;
    return n;
  });

test("moves, pauses and plays", async ({ page }) => {
  const errors = await open(page);
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBeGreaterThan(0); // software drawing can be slow to start
  await page.evaluate(() => (window as any).scene.pause());
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBe(0);
  await page.evaluate(() => (window as any).scene.play());
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBeGreaterThan(0); // software drawing can be slow to start
  expect(errors).toEqual([]);
});

test("stops drawing when scrolled away", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", '<div style="height:5000px"></div>');
    scrollTo(0, 4000);
  });
  await page.waitForTimeout(300);
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBe(0);
});

test("draws a still picture for people who ask for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBe(0);
  const size = (await page.locator("#box").screenshot()).length;
  expect(size).toBeGreaterThan(15_000); // a full picture, not an empty box
});

test("leaves the page as it was", async ({ page }) => {
  await open(page);
  const style = await page.evaluate(() => {
    (window as any).scene.destroy();
    const box = document.getElementById("box")!;
    return { style: box.getAttribute("style"), inside: box.childElementCount };
  });
  expect(style).toEqual({ style: "width: 600px; height: 136px;", inside: 0 });
});

test("changes words while running", async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(async () => {
    const { scene } = window as any;
    scene.set({ mood: "night" });
    await new Promise((r) => setTimeout(r, 1600));
    scene.set({ temple: false, river: "gentle", trees: "few" });
    scene.progress(0.8);
    scene.set({ preset: "meadow" });
    scene.progress(0.2);
  });
  expect(await page.evaluate(() => document.querySelector("canvas")!.style.background)).toContain("rgb(20, 26, 60)");
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBeGreaterThan(0); // software drawing can be slow to start
  expect(errors).toEqual([]);
});

test("can be started and taken away many times", async ({ page }) => {
  const errors = await open(page);
  const lost = await page.evaluate(async () => {
    const { meadow } = (window as any).lib;
    const box = document.getElementById("box")!;
    for (let i = 0; i < 20; i++) meadow(box, "meadow").destroy();
    const last = meadow(box, "meadow");
    const gl = box.querySelector("canvas")!.getContext("webgl2")!;
    const gone = gl.isContextLost();
    last.destroy();
    return gone;
  });
  expect(lost).toBe(false);
  expect(errors).toEqual([]);
});

test("shows a drawn picture when the browser has no 3D", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = (() => null) as never;
  });
  await open(page);
  expect(await page.evaluate(() => document.querySelector("canvas")!.style.background)).toContain("data:image/svg+xml");
  await page.evaluate(() => {
    const { scene } = window as any;
    scene.set({ mood: "night" });
    scene.progress(0.5);
    scene.destroy();
  });
  expect(await page.locator("canvas").count()).toBe(0);
});

// is the 3D running in this box, or does the small drawn picture show?
const drawnOnly = (page: import("@playwright/test").Page, box = "#box") =>
  page.evaluate((q) => document.querySelector<HTMLCanvasElement>(`${q} > canvas`)!.style.background.includes("data:image"), box);

test("a second call changes the scene that is there", async ({ page }) => {
  await open(page);
  const same = await page.evaluate(() => {
    const { lib, scene } = window as any;
    return lib.meadow("#box", { mood: "night" }) === scene;
  });
  expect(same).toBe(true);
  expect(await page.locator("#box > canvas").count()).toBe(1);
  await expect.poll(() => page.evaluate(() => document.querySelector("canvas")!.style.background)).toContain("rgb(20, 26, 60)");
});

test("lies still behind the whole page", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 500 });
  await open(page);
  const seen = await page.evaluate(async () => {
    const { lib, scene } = window as any;
    scene.destroy();
    document.body.insertAdjacentHTML("beforeend", '<div style="height:9000px">long page</div>');
    (window as any).scene = lib.meadow("body", { preset: "meadow", tune: { quality: "lite" } });
    scrollTo(0, 5000);
    await new Promise((r) => setTimeout(r, 300));
    const canvas = document.querySelector("canvas")!;
    const { top, height } = canvas.getBoundingClientRect();
    return { top, height, drawn: canvas.height, body: document.body.style.position };
  });
  expect(seen).toEqual({ top: 0, height: 500, drawn: 500, body: "" });
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBeGreaterThan(0);
});

test("starts the 3D only when the box comes near", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const { lib, scene } = window as any;
    scene.destroy();
    document.body.insertAdjacentHTML("beforeend", '<div style="height:4000px"></div><div id="far" style="height:136px"></div><div style="height:2000px"></div>');
    lib.meadow("#far", { preset: "meadow", tune: { quality: "lite" } });
  });
  await page.waitForTimeout(300);
  expect(await drawnOnly(page, "#far")).toBe(true);
  await page.evaluate(() => document.querySelector("#far")!.scrollIntoView());
  await expect.poll(() => drawnOnly(page, "#far"), { timeout: 30_000 }).toBe(false);
});

test("comes back after the browser takes the 3D away", async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => document.querySelector("canvas")!.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext());
  await expect.poll(() => drawnOnly(page), { intervals: [50] }).toBe(true);
  await expect.poll(() => drawnOnly(page), { timeout: 30_000 }).toBe(false);
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBeGreaterThan(0);
  expect(await page.locator("#box > canvas").count()).toBe(1);
  expect(errors).toEqual([]);
});

test("many scenes on one page never use up the browser's 3D", async ({ page }) => {
  const errors = await open(page);
  const count = () => page.evaluate(() => [...document.querySelectorAll<HTMLCanvasElement>(".many > canvas")].filter((c) => !c.style.background.includes("data:image")).length);
  await page.evaluate(() => {
    const { lib, scene } = window as any;
    scene.destroy();
    for (let i = 0; i < 20; i++) {
      document.body.insertAdjacentHTML("beforeend", '<div class="many" style="height:200px;width:300px"></div>');
      lib.meadow(document.body.lastElementChild, { preset: "meadow", life: false, tune: { quality: "lite", still: 1 } });
    }
  });
  expect(await page.locator(".many > canvas").count()).toBe(20);
  await page.evaluate(() => scrollTo(0, 1500));
  await page.waitForTimeout(500);
  await page.evaluate(() => scrollTo(0, 9000));
  await expect.poll(() => page.evaluate(() => (document.body.lastElementChild!.firstElementChild as HTMLElement).style.background.includes("data:image")), { timeout: 30_000 }).toBe(false);
  expect(await count()).toBeLessThanOrEqual(12);
  expect(errors).toEqual([]);
});

test("follows a change to the less-motion setting, unless someone pressed play", async ({ page }) => {
  await open(page);
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBe(0);
  await page.evaluate(() => (window as any).scene.play());
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBeGreaterThan(0);
});

test("has a pause button when asked for one", async ({ page }) => {
  await open(page, { button: true });
  await page.getByRole("button", { name: "Pause the moving picture" }).click();
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBe(0);
  await page.getByRole("button", { name: "Play the moving picture" }).click();
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBeGreaterThan(0);
  await page.evaluate(() => (window as any).scene.set({ button: { pause: "Ruko", play: "Chalo" } }));
  await expect(page.getByRole("button", { name: "Ruko" })).toBeVisible();
  await page.evaluate(() => (window as any).scene.destroy());
  expect(await page.locator("#box > *").count()).toBe(0);
});

test.describe("on a slow computer", () => {
  test.use({ deviceScaleFactor: 2 });
  test("turns light, stays light after a change, and in the end stands still", async ({ page }) => {
    // a made-up clock where every picture takes `gap` milliseconds
    await page.addInitScript(() => {
      let now = 0;
      (window as any).gap = 40;
      performance.now = () => now;
      window.requestAnimationFrame = (cb) => setTimeout(() => {
        cb((now += (window as any).gap));
        // once it is light, gaps so long that they aren't counted: nothing is decided until the test goes on
        if ((window as any).gap === 40 && document.querySelector("canvas")?.width === 600) (window as any).gap = 1000;
      }, 0) as unknown as number;
      window.cancelAnimationFrame = (id) => clearTimeout(id);
      Object.defineProperty(navigator, "hardwareConcurrency", { value: 12 });
      Object.defineProperty(navigator, "deviceMemory", { value: 8 });
      addEventListener("meadow:slow", () => ((window as any).slow = true));
    });
    await open(page, { preset: "meadow", life: false, tune: { quality: "auto" } });
    const wide = () => page.evaluate(() => document.querySelector("canvas")!.width);
    expect(await wide()).toBe(900); // sharp
    await expect.poll(wide, { timeout: 60_000 }).toBe(600); // light
    await page.evaluate(() => (window as any).scene.set({ trees: "few" }));
    expect(await wide()).toBe(600);
    expect(await page.evaluate(() => (window as any).slow)).toBeUndefined();
    await page.evaluate(() => ((window as any).gap = 90));
    await expect.poll(() => page.evaluate(() => (window as any).slow), { timeout: 60_000 }).toBe(true);
    await expect.poll(() => drawn(page), { timeout: 30_000 }).toBe(0);
  });
});

test("survives its box being rewritten, and a wrong place for the boat", async ({ page }) => {
  const errors = await open(page, { preset: "riverside" });
  await page.evaluate(() => {
    document.getElementById("box")!.innerHTML = "<p>new words</p>";
    (window as any).scene.progress(NaN);
    (window as any).scene.progress(0.5);
  });
  await expect(page.locator("#box > canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});

// clicks up the middle of the box until `done` says so; gives back a spot well inside what was hit
// (its edge moves, as it sways and jumps)
const clickUp = async (page: Page, done: () => Promise<boolean>) => {
  for (let y = 130; y > 40; y -= 8) {
    await page.mouse.click(300, y);
    if (await done()) return y - 12;
  }
  return 0;
};
const count = (page: Page, name: string) => page.evaluate((n) => (window as any)[n] ?? 0, name);

test("a click on a thing reaches it, and the page's own links come first", async ({ page }) => {
  const errors = await open(page, { trees: false, life: false });
  await page.evaluate(() => {
    const w = window as any;
    w.scene.add("bush", { across: 0.5, back: 0.4, size: 1.5 }).on("click", (bush: any) => {
      w.clicks = (w.clicks ?? 0) + 1;
      bush.jump().color("red");
    }).on("hover", () => (w.hovers = (w.hovers ?? 0) + 1)).on("leave", () => (w.leaves = (w.leaves ?? 0) + 1));
  });
  const y = await clickUp(page, async () => (await count(page, "clicks")) > 0);
  expect(y).toBeGreaterThan(0);
  const cursor = () => page.evaluate(() => document.getElementById("box")!.style.cursor);
  await page.mouse.move(20, 10);
  await expect.poll(() => page.evaluate(() => document.getElementById("box")!.style.cursor)).toBe("");
  await page.evaluate(() => Object.assign(window, { hovers: 0, leaves: 0 }));
  await page.mouse.move(300, y);
  await expect.poll(() => count(page, "hovers")).toBe(1);
  expect(await cursor()).toBe("pointer");
  await page.mouse.move(20, 10);
  await expect.poll(() => count(page, "leaves")).toBe(1);
  expect(await cursor()).toBe("");
  // beside it there is nothing to click
  const before = await count(page, "clicks");
  await page.mouse.click(80, y);
  expect(await count(page, "clicks")).toBe(before);
  // words over it let a click through, a link does not
  await page.evaluate(() => document.getElementById("box")!.insertAdjacentHTML("beforeend", '<p id="words" style="position:absolute;inset:0;margin:0">words</p>'));
  await page.mouse.click(300, y);
  await expect.poll(() => count(page, "clicks")).toBe(before + 1);
  await page.evaluate(() => void (document.getElementById("words")!.innerHTML = '<a href="#there" style="position:absolute;inset:0">link</a>'));
  await page.mouse.click(300, y);
  expect(await count(page, "clicks")).toBe(before + 1);
  expect(page.url()).toContain("#there");
  // and nothing is left behind
  await page.evaluate(() => {
    document.getElementById("words")!.remove();
    (window as any).scene.destroy();
  });
  await page.mouse.click(300, y);
  expect(await count(page, "clicks")).toBe(before + 1);
  expect(await page.evaluate(() => document.getElementById("box")!.getAttribute("style"))).toBe("width: 600px; height: 136px;");
  expect(errors).toEqual([]);
});

test("a changed scene stays changed when the browser takes the 3D away", async ({ page }) => {
  const errors = await open(page, { trees: false, life: false });
  await page.evaluate(() => {
    const w = window as any;
    w.lib.make("hut", (hut: any) => hut.box(0.6, 0.5, 0.5).color("#ff00ff"));
    w.scene.add("hut", { across: 0.5, back: 0.3 }).each((o: any) => {
      w.hut = o;
      w.built = (w.built ?? 0) + 1;
    });
    document.querySelector("canvas")!.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext();
  });
  await expect.poll(() => count(page, "built"), { timeout: 30_000 }).toBe(2);
  await page.evaluate(() => (window as any).scene.set({ river: "gentle" }));
  expect(await count(page, "built")).toBe(3);
  expect(await page.evaluate(() => (window as any).hut.scale.x)).toBe(1);
  expect(errors).toEqual([]);
});

test("a new mood and a still picture, asked for together, both come", async ({ page }) => {
  await open(page);
  await expect.poll(() => drawn(page), { timeout: 30_000 }).toBeGreaterThan(0);
  await page.evaluate(() => (window as any).scene.set({ mood: "night", tune: { still: 2 } }));
  expect(await page.evaluate(() => document.querySelector("canvas")!.style.background)).toContain("rgb(20, 26, 60)");
});

test("a change shows in a still picture, and before the 3D starts", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, { trees: false, life: false });
  const look = async () => (await page.locator("#box").screenshot()).toString("base64");
  const before = await look();
  await page.evaluate(() => (window as any).scene.find("ground").color("red"));
  await page.waitForTimeout(300);
  const red = await look();
  expect(red).not.toBe(before);
  await page.evaluate(() => (window as any).scene.find("ground").color("#86b55a"));
  await page.waitForTimeout(300);
  expect(await look()).toBe(before);
  // far down the page, where nothing has started yet
  await page.evaluate(() => {
    const w = window as any;
    document.body.insertAdjacentHTML("beforeend", '<div style="height:3000px"></div><div id="low" style="height:136px"></div>');
    w.low = w.lib.meadow("#low", { tune: { quality: "lite" } });
    w.low.add("palm", { many: 3, name: "mine" }).size(2).each(() => (w.palms = (w.palms ?? 0) + 1));
  });
  expect(await count(page, "palms")).toBe(0);
  await page.evaluate(() => document.getElementById("low")!.scrollIntoView());
  await expect.poll(() => count(page, "palms"), { timeout: 30_000 }).toBe(3);
});

test("the tag works, with words inside and changing words", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/tag.html");
  await page.waitForSelector("meadow-scene > canvas", { state: "attached" });
  await expect(page.locator("#inside")).toBeVisible();
  await page.evaluate(() => {
    const tag = document.querySelector("meadow-scene")!;
    tag.setAttribute("mood", "night");
    tag.setAttribute("river", "");
    tag.setAttribute("add", "a hut, 2 sheep");
    tag.removeAttribute("preset");
  });
  expect(await page.locator("meadow-scene > canvas").count()).toBe(1);
  await page.evaluate(() => document.querySelector("meadow-scene")!.remove());
  expect(errors).toEqual([]);
});

for (const name of Object.keys(GUIDES)) {
  test(`the guide page for ${name} works`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.text().startsWith("meadow:") && errors.push(m.text()));
    await page.goto(`/guides/${name}.html`);
    await expect(page.locator("header > canvas")).toHaveCount(1);
    await expect(page.locator(".guides [aria-current]")).toHaveText(GUIDES[name as keyof typeof GUIDES]);
    expect(await page.locator("article pre").count()).toBeGreaterThan(0);
    // round, though this site gives every button a smallest height
    expect(await page.locator("header > button").boundingBox()).toMatchObject({ width: 36, height: 36 });
    // links to other files must have become links to pages or to GitHub
    expect(await page.locator('a[href$=".md"]:not([href^="https://"])').count()).toBe(0);
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    expect(errors).toEqual([]);
  });
}

test("the front page works", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("header canvas, #cards canvas, #wood canvas")).toHaveCount(6);
  await page.locator("#mood").getByText("dusk", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-mood", "dusk");
  await page.locator("#hold").click();
  await expect(page.locator("#hold")).toHaveText("Play");
  // nothing sticks out sideways on a phone
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.locator('#cards a[href$="#vrindavan"]').click();
  await expect(page.locator("#made")).toContainText('<div data-meadow="vrindavan" data-mood="day" style="height: 360px">');
  expect(errors).toEqual([]);
});

test.describe("the playground", () => {
  const open = async (page: Page, hash = "") => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.text().startsWith("meadow:") && errors.push(m.text()));
    await page.goto(`/playground.html${hash}`);
    await page.locator("details").evaluateAll((all) => all.forEach((d) => ((d as HTMLDetailsElement).open = true)));
    return errors;
  };
  const made = (page: Page) => page.locator("#made");
  const slide = (page: Page, name: string, value: number) => page.getByRole("slider", { name }).fill(String(value));

  test("writes the code for what you pick, and goes back", async ({ page }) => {
    const errors = await open(page);
    await expect(made(page)).toHaveText(/^<div data-meadow="riverside" data-mood="day" style="height: 360px">/);
    await page.locator("#panel").getByText("Night", { exact: true }).click();
    await slide(page, "Cows", 4);
    await slide(page, "Height of the box", 200);
    await expect(made(page)).toHaveText(/^<div data-meadow="riverside" data-mood="night" data-tune='{"cows":4}' style="height: 200px">/);
    await page.waitForTimeout(500); // that is one step
    await page.locator("#panel").getByText("None", { exact: true }).first().click(); // no river
    await expect(page.getByRole("slider", { name: "Ducks" })).toBeDisabled();
    await page.locator("#undo").click();
    await expect(page.getByRole("slider", { name: "Ducks" })).toBeEnabled();
    await expect(made(page)).toContainText('data-mood="night"');
    await page.locator("#again").click();
    await expect(made(page)).toContainText('data-mood="day" style="height: 360px"');
    expect(errors).toEqual([]);
  });

  test("puts in what you say, and explains what it doesn't know", async ({ page }) => {
    await open(page);
    const words = page.getByRole("textbox", { name: "In your own words" });
    await words.fill("a big red house on the left");
    await expect(made(page)).toContainText('data-add="a big red house on the left"');
    await page.getByRole("button", { name: "a windmill" }).click();
    await expect(words).toHaveValue("a big red house on the left, a windmill");
    await expect(made(page)).toContainText('data-add="a big red house on the left, a windmill"');
    await words.fill("a hut, 3 dragons");
    await expect(page.locator("#panel [role=status]")).toContainText("dragons");
    await words.press("Enter"); // stays on the page
    await words.fill("");
    await expect(made(page)).not.toContainText("data-add");
  });

  test("the link brings back the same scene", async ({ page }) => {
    await open(page);
    await page.locator("#surprise").click();
    await page.locator("#panel").getByText("Behind the whole page").click();
    await page.waitForTimeout(600);
    const [code, link] = [await made(page).textContent(), page.url()];
    await page.goto("about:blank");
    await page.goto(link);
    await expect(made(page)).toHaveText(code!);
    // a broken link starts a fresh scene
    await page.goto("about:blank");
    const errors = await open(page, "#scene=%7Bbroken");
    await expect(made(page)).toContainText('data-meadow="riverside"');
    expect(errors).toEqual([]);
  });

  test("every setting can be moved, and every kind of site has its code", async ({ page }) => {
    const errors = await open(page);
    await page.locator("#panel").getByText("Vrindavan", { exact: true }).click();
    for (const pick of await page.locator("#panel label.pick").all()) if (!(await pick.textContent())!.includes("None")) await pick.click();
    for (const tick of await page.locator("#panel label.tick").all()) if (await tick.isVisible()) await tick.click();
    for (const slider of await page.getByRole("slider").all()) if (await slider.isEnabled()) await slider.fill((await slider.getAttribute("max"))!);
    for (const site of await page.locator("#site label").all()) {
      await site.click();
      await expect(page.locator("#steps h3")).toHaveCount(2);
      await expect(made(page)).toContainText("meadow");
      expect(await page.locator("#steps pre").count()).toBeGreaterThan(1);
    }
    await expect(page.locator("#scene > canvas")).toHaveCount(1);
    await expect(page.locator("#live")).toBeVisible();
    await page.setViewportSize({ width: 360, height: 740 });
    await expect(page.locator("#live")).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    expect(errors).toEqual([]);
  });
});
