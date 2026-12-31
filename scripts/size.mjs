// Fails when the package grows past its size limits (gzipped). Run after a build.
import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";

const kb = (files) => files.reduce((sum, f) => sum + gzipSync(readFileSync(`dist/${f}`), { level: 9 }).length, 0) / 1024;
const js = readdirSync("dist").filter((f) => f.endsWith(".js"));
const whole = ["meadow.min.js", "meadow.module.js"];
const checks = [
  ["our code (three.js not counted)", kb(js.filter((f) => !whole.includes(f))), 35],
  ...whole.map((f) => [`${f}, with three.js`, kb([f]), 185]),
];
let ok = true;
for (const [name, size, limit] of checks) {
  console.log(`${size <= limit ? "ok  " : "TOO BIG"} ${name}: ${size.toFixed(1)} KB of ${limit} KB`);
  ok &&= size > 1 && size <= limit;
}
process.exit(ok ? 0 : 1);
