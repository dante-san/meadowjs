import { expect, test } from "@playwright/test";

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
    const { vrindavan } = (window as any).lib;
    const box = document.getElementById("box")!;
    for (let i = 0; i < 20; i++) vrindavan(box, "meadow").destroy();
    const last = vrindavan(box, "meadow");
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

test("the tag works, with words inside and changing words", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/tag.html");
  await page.waitForSelector("vrindavan-scene > canvas", { state: "attached" });
  await expect(page.locator("#inside")).toBeVisible();
  await page.evaluate(() => {
    const tag = document.querySelector("vrindavan-scene")!;
    tag.setAttribute("mood", "night");
    tag.setAttribute("river", "");
    tag.removeAttribute("preset");
  });
  expect(await page.locator("vrindavan-scene > canvas").count()).toBe(1);
  await page.evaluate(() => document.querySelector("vrindavan-scene")!.remove());
  expect(errors).toEqual([]);
});

test("the playground works", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByText("meadow", { exact: true }).click();
  await page.getByText("night", { exact: true }).click();
  await expect(page.locator("#js")).toHaveText('vrindavan("#header", { preset: "meadow", mood: "night" });');
  await expect(page.locator("#html")).toHaveText('<vrindavan-scene preset="meadow" mood="night"></vrindavan-scene>');
  expect(errors).toEqual([]);
});
