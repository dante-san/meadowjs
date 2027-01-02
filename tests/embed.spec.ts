import { readFileSync, readdirSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";

// The built files, on pages like the ones people have. Run `npm run build` first.
const FILES: Record<string, string> = {
  "/meadow.min.js": "dist/meadow.min.js",
  "/meadow.module.js": "dist/meadow.module.js",
  "/require.js": "node_modules/requirejs/require.js",
};
async function visit(page: Page, html: string, headers: Record<string, string> = {}) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.route("http://site.test/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (FILES[pathname]) return route.fulfill({ contentType: "text/javascript", body: readFileSync(FILES[pathname], "utf8") });
    if (pathname === "/") return route.fulfill({ contentType: "text/html", headers, body: `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><body>${html}</body>` });
    return route.fulfill({ status: 404 });
  });
  await page.goto("http://site.test/");
  return errors;
}
const LITE = `data-tune='{"quality":"lite"}'`;
const canvases = (page: Page) => page.locator("canvas").count();
// the sky's colours are in the canvas's own background once the 3D runs
const running = (page: Page, box: string) =>
  expect.poll(() => page.evaluate((q) => {
    const css = document.querySelector<HTMLElement>(`${q} > canvas`)?.style.background ?? "";
    return css.includes("gradient") && !css.includes("data:image");
  }, box), { timeout: 30_000 }).toBe(true);
const NIGHT = "rgb(20, 26, 60)";

test("one normal script starts what is written in the page", async ({ page }) => {
  const errors = await visit(page, `
    <script src="/meadow.min.js" defer></script>
    <div id="a" data-meadow ${LITE} style="height:200px"><h1>Words</h1></div>
    <div id="b" data-meadow="riverside" data-mood="night" ${LITE} style="height:200px"></div>
    <meadow-scene id="c" preset="banner" tune='{"quality":"lite"}' style="height:120px"></meadow-scene>`);
  for (const box of ["#a", "#b", "#c"]) await running(page, box);
  await expect(page.locator("h1")).toBeVisible();
  expect(await page.evaluate(() => document.querySelector<HTMLElement>("#b > canvas")!.style.background)).toContain(NIGHT);
  expect(errors).toEqual([]);
});

test("the script may stand in the head without defer, at the end, or be loaded late", async ({ page }) => {
  await visit(page, `<script src="/meadow.min.js"></script><div id="a" data-meadow ${LITE} style="height:200px"></div>`);
  await running(page, "#a");
  await visit(page, `<div id="a" data-meadow ${LITE} style="height:200px"></div>
    <script>addEventListener("load", () => setTimeout(() => document.body.append(Object.assign(document.createElement("script"), { src: "/meadow.min.js" })), 200))</script>`);
  await running(page, "#a");
});

test("the script loaded twice still makes one scene", async ({ page }) => {
  const errors = await visit(page, `
    <script src="/meadow.min.js" defer></script><script>window.addEventListener("DOMContentLoaded", () => (window.first = meadow))</script>
    <script src="/meadow.min.js?again" defer></script><div id="a" data-meadow ${LITE} style="height:200px"></div>`);
  await running(page, "#a");
  expect(await canvases(page)).toBe(1);
  expect(errors).toEqual([]);
});

test("a script after it can add its own things, and scenes added later are found", async ({ page }) => {
  const errors = await visit(page, `
    <script src="/meadow.min.js"></script>
    <script>
      meadow.addScene("farm", { river: "gentle", mood: "night" });
      meadow.addTree("pole", (size, seed, kit) => {
        const tree = new kit.Group();
        const crown = new kit.Group();
        crown.add(new kit.Mesh(new kit.BoxGeometry(0.1, 1, 0.1), kit.mat("red")));
        tree.add(crown);
        window.made = (window.made || 0) + 1;
        return { tree, crown };
      });
    </script>
    <div id="a" data-meadow="farm" ${LITE} style="height:200px"></div>`);
  await running(page, "#a");
  expect(await page.evaluate(() => document.querySelector<HTMLElement>("#a > canvas")!.style.background)).toContain(NIGHT);
  expect(await page.evaluate(() => (window as any).made)).toBeGreaterThan(0);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `<div id="late" data-meadow data-tune='{"quality":"lite"}' style="height:200px"></div>`);
    (window as any).meadow.scan();
    (window as any).meadow.scan();
  });
  await running(page, "#late");
  expect(await canvases(page)).toBe(2);
  expect(errors).toEqual([]);
});

test("a script of the page's own gets the scene as it is written, and can change it with no 3D knowledge", async ({ page }) => {
  const errors = await visit(page, `<script src="/meadow.min.js"></script>
    <div id="a" data-meadow="riverside" data-mood="night" ${LITE} style="height:200px"></div>
    <script>
      meadow.make("hut", (hut) => { hut.box(0.6, 0.4, 0.5).color("#c98b5a"); });
      const scene = meadow("#a");
      window.first = document.querySelector("#a > canvas").style.background;
      window.builds = 0;
      scene.add("hut", { across: 0.7 }).each(() => window.builds++);
    </script>`);
  await running(page, "#a");
  expect(await page.evaluate(() => (window as any).first)).toContain(NIGHT);
  expect(await page.evaluate(() => (window as any).builds)).toBe(1);
  expect(errors).toEqual([]);
});

test("works beside RequireJS, as in Magento", async ({ page }) => {
  // as a plain script on a page that has RequireJS
  const plain = await visit(page, `<script src="/require.js"></script><script src="/meadow.min.js"></script><div id="a" data-meadow ${LITE} style="height:200px"></div>`);
  await running(page, "#a");
  expect(plain).toEqual([]);
  // and loaded by RequireJS itself
  const errors = await visit(page, `<script src="/require.js"></script><div id="b" style="height:200px"></div>
    <script>
      require.config({ paths: { meadow: "/meadow.min" }, shim: { meadow: { exports: "meadow" } } });
      require(["meadow"], (meadow) => meadow("#b", { mood: "night", tune: { quality: "lite" } }));
    </script>`);
  await running(page, "#b");
  expect(errors).toEqual([]);
});

test("works as a module, and behind the whole page", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 400 });
  const errors = await visit(page, `<div style="height:5000px">long page</div>
    <script type="module">import { meadow } from "/meadow.module.js"; meadow("body", { tune: { quality: "lite" } });</script>`);
  await running(page, "body");
  expect(await page.evaluate(() => document.querySelector("canvas")!.height)).toBe(400);
  expect(errors).toEqual([]);
});

test("works under a strict security policy, and asks no other site for anything", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  const errors = await visit(page, `<script src="/meadow.min.js" defer></script><div id="a" data-meadow data-button data-tune='{"quality":"lite"}'></div>`, {
    "content-security-policy": "default-src 'none'; script-src 'self'; img-src data:",
  });
  await running(page, "#a");
  await expect(page.getByRole("button", { name: "Pause the moving picture" })).toBeVisible();
  expect(errors).toEqual([]);
  expect(asked.filter((p) => !p.startsWith("image/"))).toEqual(["/", "/meadow.min.js"]);
});

test("a scene in plain words needs no code", async ({ page }) => {
  const said: string[] = [];
  page.on("console", (m) => m.text().startsWith("meadow:") && said.push(m.text()));
  const errors = await visit(page, `<script src="/meadow.min.js" defer></script><div id="a" data-meadow="riverside" data-add="a hut on the left, 2 sheep, 3 dragons" ${LITE} style="height:300px"></div>`);
  await running(page, "#a");
  const count = (name: string) => page.evaluate((name) => {
    let n = 0;
    (window as any).meadow("#a").find(name).each(() => n++);
    return n;
  }, name);
  await expect.poll(() => count("hut")).toBe(1);
  expect(await count("sheep")).toBe(2);
  expect(said).toEqual([expect.stringContaining("dragons")]);
  expect(errors).toEqual([]);
});

for (const guide of ["plain-words", "change-anything"]) test(`everything written in the guide ${guide} works as it stands`, async ({ page }) => {
  const said: string[] = [];
  page.on("console", (m) => m.text().startsWith("meadow:") && said.push(m.text()));
  const code = [...readFileSync(`docs/${guide}.md`, "utf8").matchAll(/```js\r?\n([\s\S]*?)```/g)].map(([, js]) => `{ ${js} }`);
  expect(code.length).toBeGreaterThan(1);
  const errors = await visit(page, `<script src="/meadow.min.js"></script><div id="header" ${LITE} style="height:300px"></div>
    <script>const scene = meadow("#header", { preset: "vrindavan", tune: { quality: "lite" } });</script>
    ${code.map((js) => `<script>${js}</script>`).join("\n")}`);
  await running(page, "#header");
  await page.waitForTimeout(1000);
  expect(said).toEqual([]);
  expect(errors).toEqual([]);
});

for (const file of readdirSync("examples")) {
  test(`the example ${file} works`, async ({ page }) => {
    const said: string[] = [];
    page.on("pageerror", (e) => said.push(e.message));
    page.on("console", (m) => m.text().startsWith("meadow:") && said.push(m.text()));
    await page.route("https://dante-san.github.io/meadowjs/meadow.min.js", (route) => route.fulfill({ contentType: "text/javascript", body: readFileSync(FILES["/meadow.min.js"], "utf8") }));
    await page.route("http://site.test/", (route) => route.fulfill({ contentType: "text/html", body: readFileSync(`examples/${file}`, "utf8") }));
    await page.goto("http://site.test/");
    await running(page, file === "whole-page.html" ? "body" : "[data-meadow]");
    await page.waitForTimeout(1000); // a few pictures, so the movement has run too
    expect(said).toEqual([]);
  });
}
