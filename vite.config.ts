import { copyFileSync, readFileSync } from "node:fs";
import { type UserConfig, defineConfig } from "vite";
import { guideFiles, guides } from "./playground/guides.ts";

const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const banner = `/*! MeadowJS ${version} | MIT licence | includes three.js (MIT licence, (c) three.js authors) */`;

// `vite` serves the website (playground/). The builds, one per --mode:
//   npm     for people with a build step; three.js left out, the site brings its own
//   module  one file with three.js inside, for <script type="module">
//   script  one file with three.js inside, for a normal <script>; gives the page `meadow`
//   site    the website, with the one-file script beside it for people to use (after the others)
export default defineConfig(({ command, mode }): UserConfig => {
  if (command === "serve") return { root: "playground", plugins: [guides()], server: { port: 5180, fs: { allow: [".."] } } };
  const build = { target: "es2022", minify: true } as const;
  if (mode === "site") {
    return {
      root: "playground",
      base: "./",
      build: { ...build, outDir: "../site", emptyOutDir: true, chunkSizeWarningLimit: 900, rollupOptions: { input: ["playground/index.html", "playground/playground.html", ...guideFiles] } },
      plugins: [
        guides(),
        {
          name: "extras",
          closeBundle() {
            copyFileSync("dist/meadow.min.js", "site/meadow.min.js");
            copyFileSync("tests/shots/riverside-dusk-hero.png", "site/preview.png");
          },
        },
      ],
    };
  }
  const one = (entry: string, name: string, format: "es" | "iife"): UserConfig => ({
    publicDir: false,
    build: {
      ...build,
      emptyOutDir: false,
      lib: { entry, formats: [format], name: "meadow", fileName: () => name },
      rollupOptions: { output: { postBanner: banner, exports: format === "iife" ? "default" : "named" } },
    },
  });
  if (mode === "script") return one("src/global.ts", "meadow.min.js", "iife");
  if (mode === "module") return one("src/cdn.ts", "meadow.module.js", "es");
  return {
    publicDir: false,
    build: {
      ...build,
      emptyOutDir: true,
      lib: { entry: { meadow: "src/index.ts", element: "src/tag.ts" }, formats: ["es"], fileName: (_, name) => `${name}.js` },
      rollupOptions: { external: ["three"] },
    },
  };
});
