import { defineConfig } from "vite";

// `vite` serves the playground; `vite build` makes the npm build (three.js left out, the site
// brings its own); `vite build --mode cdn` makes one ready file with three.js inside
export default defineConfig(({ command, mode }) => {
  if (command === "serve") return { root: "playground", server: { port: 5180, fs: { allow: ["..", process.env.COMPARE ?? ".."] } } };
  const cdn = mode === "cdn";
  return {
    publicDir: false,
    build: {
      target: "es2022",
      emptyOutDir: !cdn,
      lib: {
        entry: cdn ? "src/cdn.ts" : "src/index.ts",
        formats: ["es"],
        fileName: () => (cdn ? "vrindavan.cdn.js" : "vrindavan.js"),
      },
      rollupOptions: { external: cdn ? [] : ["three"] },
    },
  };
});
