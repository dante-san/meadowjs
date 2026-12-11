import { expect, test } from "@playwright/test";

// One still picture per preset, mood and box shape, compared with the ones in tests/shots.
// After a wanted change: npx playwright test --update-snapshots, and look at the new pictures.
const presets = ["vrindavan", "meadow", "riverside", "banner"];
const moods = ["dawn", "day", "dusk", "night"];
const boxes = { strip: [1440, 136], phone: [390, 88], hero: [1200, 500] };

const address = (w: number, h: number, o: object) => `/shot.html?w=${w}&h=${h}&o=${encodeURIComponent(JSON.stringify(o))}`;

for (const preset of presets)
  for (const mood of moods)
    for (const [box, [width, height]] of Object.entries(boxes))
      test(`${preset} ${mood} ${box}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto(address(width, height, { preset, mood }));
        await page.waitForSelector("body[data-ready]");
        await expect(page).toHaveScreenshot(`${preset}-${mood}-${box}.png`);
      });
