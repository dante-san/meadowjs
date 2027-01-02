import { type Options, resolve } from "../src/options";

// Turns a scene made in the playground into the code people copy

/** A scene made in the playground: its settings, and the box it sits in. */
export interface Made {
  options: Options;
  height: number;
  /** Behind the whole page, instead of in a box. */
  page: boolean;
}

/** Only what needs saying: leaves out every setting that changes nothing. */
export function shortest(options: Options): Options {
  const all = { ...options, tune: { ...options.tune } } as Record<string, any> & { tune: Record<string, unknown> };
  const result = () => JSON.stringify(resolve(all));
  const wanted = result();
  for (const from of [all.tune, all]) {
    // the ready-made scene last: with it, most other words needn't be said
    for (const key of Object.keys(from).sort((a, b) => Number(a === "preset") - Number(b === "preset"))) {
      if (from === all && key === "tune") continue;
      const value = from[key];
      delete from[key];
      if (result() !== wanted) from[key] = value;
    }
  }
  const { preset, tune, ...words } = all;
  return { ...(preset && { preset }), ...words, ...(Object.keys(tune).length && { tune }) };
}

const quoted = (text: string) => text.replace(/&/g, "&amp;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
const NAME = /^[a-zA-Z]\w*$/;
/** Written the way people write JavaScript: { mood: "night" } */
function written(value: unknown, indent = "", wide = 70): string {
  if (Array.isArray(value)) return `[${value.map((v) => written(v)).join(", ")}]`;
  if (typeof value !== "object" || value === null) return JSON.stringify(value).replace(/</g, "\\u003c"); // so words can't end the script
  const pairs = (deeper: string) => Object.entries(value).map(([k, v]) => `${NAME.test(k) ? k : JSON.stringify(k)}: ${written(v, deeper, wide)}`);
  const line = `{ ${pairs(indent).join(", ")} }`;
  if (line.length <= wide && !line.includes("\n")) return line;
  return `{\n${pairs(`${indent}  `).map((p) => `${indent}  ${p},\n`).join("")}${indent}}`;
}
/** `"riverside"`, `{ mood: "night" }` or nothing: what follows the box in meadow("#header", …). */
function said(options: Options, indent = "") {
  const keys = Object.keys(options);
  if (!keys.length) return "";
  return `, ${keys.length === 1 && options.preset ? JSON.stringify(options.preset) : written(options, indent)}`;
}

/** The scene as HTML, for any page that has the script. */
export function asHtml({ options, height, page }: Made): string {
  const short = shortest(options);
  if (page) return `<script>\n  addEventListener("load", () => {\n    meadow("body"${said(short, "    ")});\n  });\n</script>`;
  const { preset, ...rest } = short;
  const words = Object.entries(rest).map(([k, v]) => (typeof v === "object" ? ` data-${k}='${quoted(JSON.stringify(v))}'` : ` data-${k}="${quoted(String(v)).replace(/"/g, "&quot;")}"`));
  return `<div data-meadow${preset ? `="${preset}"` : ""}${words.join("")} style="height: ${height}px">\n  Your words\n</div>`;
}

/** The scene as JavaScript, for sites with a build step. */
export const asScript = ({ options, page }: Made) => `import { meadow } from "meadowjs";\n\nmeadow("${page ? "body" : "#header"}"${said(shortest(options))});`;

export function asReact({ options, height, page }: Made): string {
  const call = `meadow(${page ? "document.body" : "box.current"}${said(shortest(options), "    ")})`;
  if (page) return `import { useEffect } from "react";\nimport { meadow } from "meadowjs";\n\nexport function Scene() {\n  useEffect(() => {\n    const scene = ${call};\n    return () => scene.destroy();\n  }, []);\n  return null;\n}`;
  return `import { useEffect, useRef } from "react";\nimport { meadow } from "meadowjs";\n\nexport function Scene({ children }) {\n  const box = useRef(null);\n  useEffect(() => {\n    const scene = ${call};\n    return () => scene.destroy();\n  }, []);\n  return <div ref={box} style={{ height: ${height} }}>{children}</div>;\n}`;
}
