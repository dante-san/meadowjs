import { type UserConfig, defineConfig } from "vite";

// `vite` serves the playground; `vite build` makes the npm build (three.js left out, the site
// brings its own); `vite build --mode cdn` makes one ready file with three.js inside
export default defineConfig(({ command, mode }): UserConfig => {
  if (command === "serve") return { root: "playground", server: { port: 5180, fs: { allow: [".."] } } };
  const cdn = mode === "cdn";
  return {
    publicDir: false,
    build: {
      target: "es2022",
      minify: true,
      emptyOutDir: !cdn,
      lib: {
        entry: cdn ? { "meadow.cdn": "src/cdn.ts" } : { meadow: "src/index.ts", element: "src/element.ts" },
        formats: ["es"],
        fileName: (_, name) => `${name}.js`,
      },
      rollupOptions: { external: cdn ? [] : ["three"] },
    },
  };
});
