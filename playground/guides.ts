import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Marked } from "marked";
import type { Plugin } from "vite";

// The guide pages of the website, made from docs/*.md, so each guide is written once.
// A new guide is one file in docs/ and one line here.
export const GUIDES = {
  wordpress: "WordPress",
  magento: "Magento",
  drupal: "Drupal",
  laravel: "Laravel",
  react: "React",
  "plain-words": "Say what you want to see",
  "change-anything": "Change anything",
  "add-ons": "Add your own things",
};
type Guide = keyof typeof GUIDES;
const ABOUT: Partial<Record<Guide, string>> = {
  "plain-words": "Houses, windmills, bridges and sheep in your MeadowJS scene, in plain words and without code.",
  "change-anything": "Find, change, add and build things in a MeadowJS scene, without knowing 3D.",
  "add-ons": "How to add your own trees, animals, scenes and skies to MeadowJS.",
};

const REPO = "https://github.com/dante-san/meadowjs";
const plain = (html: string) => html.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// links between the files in docs/ go to the other page; links to the rest of the code go to GitHub
const link = (href: string) => {
  const other = /^([\w-]+)\.md(#.*)?$/.exec(href);
  if (other && other[1] in GUIDES) return `./${other[1]}.html${other[2] ?? ""}`;
  return href.startsWith("../") ? `${REPO}/blob/main/${href.slice(3)}` : href;
};
const marked = new Marked({
  renderer: {
    link({ href, tokens }) {
      return `<a href="${link(href)}"${href.endsWith(".js") ? " download" : ""}>${this.parser.parseInline(tokens)}</a>`;
    },
    code: ({ text, lang }) => `<div class="copyable"><pre${lang ? ` data-lang="${lang}"` : ""}>${plain(text)}</pre><button type="button" data-copy>Copy</button></div>`,
  },
});

const read = (name: string) => readFileSync(`docs/${name}.md`, "utf8").replace(/\r/g, "");
// the playground shows how to load the script on each kind of site, taken from its guide
const STEPS = "virtual:first-steps";
function firstSteps() {
  const step = (name: string) => {
    const found = /\n## (1\. .+\n[\s\S]*?)(?=\n## )/.exec(read(name));
    if (!found) throw new Error(`docs/${name}.md needs a part called "## 1. Load the script": the playground shows it.`);
    return marked.parse(`### ${found[1]}`);
  };
  return Object.fromEntries(["wordpress", "magento", "drupal", "laravel"].map((name) => [name, step(name)]));
}

function page(name: Guide) {
  const [, title, text] = /^# (.+)\n([\s\S]*)$/.exec(read(name))!;
  const about = ABOUT[name] ?? `${title}: how to add a living landscape to your site, step by step.`;
  const list = Object.entries(GUIDES).map(([n, t]) => `<a href="./${n}.html"${n === name ? ' aria-current="page"' : ""}>${t}</a>`).join("");
  return `<!doctype html>
<html lang="en" data-mood="day">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <meta name="description" content="${about}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${about}" />
    <meta property="og:image" content="https://dante-san.github.io/meadowjs/preview.png" />
    <link rel="stylesheet" href="../style.css" />
  </head>
  <body class="guide" data-guide="${name}">
    <header ${name === "add-ons" ? 'data-meadow="farm"' : `data-meadow="riverside" data-tune='{"kinds":["mango","ashoka","bush"]}'${name === "plain-words" ? ' data-add="a red house on the left, a bridge, 3 sheep, a windmill far right"' : ""}`} data-button="true">
      <nav aria-label="Main">
        <a class="name" href="../index.html">MeadowJS</a>
        <a href="../index.html#scenes">Scenes</a>
        <a href="../playground.html">Playground</a>
        <a href="${REPO}">GitHub</a>
      </nav>
      <h1>${title}</h1>
    </header>
    <main class="paper">
      <div class="wide">
        <nav class="guides" aria-label="Guides">${list}</nav>
        <article>
          ${marked.parse(text)}
        </article>
      </div>
    </main>
    <footer class="grass">
      <div class="wide">
        <p>Something not clear, or not working? <a href="${REPO}/issues">Tell us about it</a>, or <a href="${REPO}/edit/main/docs/${name}.md">make this guide better</a>.</p>
      </div>
    </footer>
    <script type="module" src="../guide.ts"></script>
  </body>
</html>`;
}

const file = (name: string) => resolve(`playground/guides/${name}.html`).replace(/\\/g, "/");
const files = new Map(Object.keys(GUIDES).map((name) => [file(name), name as Guide]));
export const guideFiles = [...files.keys()];

export const guides = (): Plugin => ({
  name: "guides",
  resolveId: (id) => (id === STEPS ? `\0${STEPS}` : files.has(id.replace(/\\/g, "/")) ? id.replace(/\\/g, "/") : null),
  load: (id) => (id === `\0${STEPS}` ? `export default ${JSON.stringify(firstSteps())}` : files.has(id) ? page(files.get(id)!) : null),
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const name = /^\/guides\/([\w-]+)\.html(\?.*)?$/.exec(req.url ?? "")?.[1];
      if (!name || !(name in GUIDES)) return next();
      res.setHeader("Content-Type", "text/html");
      res.end(await server.transformIndexHtml(req.url!, page(name as Guide)));
    });
  },
});
