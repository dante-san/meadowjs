# Helping out

```bash
npm install
npx playwright install chromium   # once, for the browser tests
npm run dev        # the website, at http://localhost:5180 (the playground is /playground.html)
npm test           # quick checks of the layout, the settings and how much is drawn
npm run build && npm run test:page  # checks in a real browser, with pictures
```

## Something new is one file

**A tree:** copy `src/trees/ashoka.ts`, change it, and add it to the list in `src/trees/index.ts`.

**An animal:** copy `src/animals/deer.ts`, change it, and add it to the list in `src/animals/index.ts`.

That's all: its name works in `tune` and in the messages straight away. [docs/add-ons.md](docs/add-ons.md) explains the pieces; things inside MeadowJS work the same way as ones added from outside.

Before you send it:

1. Look at it in the playground, at every screen size.
2. Run `npm run test:page -- --update-snapshots` and look at the pictures that changed. Send them along.
3. `npm run lint`, `npm run typecheck`, `npm test` and `npm run size` must pass.

## Where things are

- `src/meadow.ts`: the `meadow()` call: the canvas, starting and stopping, following the page
- `src/options.ts`: the words people can use, and checking them
- `src/registry.ts`: everything a scene can be made of, and the ready-made scenes
- `src/add.ts`: the `add…` functions
- `src/find.ts`: `scene.find()` and `scene.add()`, and remembering what people changed
- `src/make.ts`: building things from simple shapes
- `src/scene.ts`: puts the parts of a scene together
- `src/parts/`: one file per part (river, trees, sky…): where its things go and how they move
- `src/trees/`, `src/animals/`: one file per kind
- `src/things/`: the other shapes: the boat, the temple, people
- `src/global.ts`: the one-file version for a normal script tag
- `src/ready.ts`: the ready-made house, windmill, sheep and so on, built with the same shapes everyone has
- `src/say.ts`: reads plain words such as "a red house on the left". A new word is one entry in a list
- `playground/`: the website. Its playground lists every tree and animal by itself, so yours is there too
- `docs/`: the guides. The website shows them too: a new one is a file here and a line in `playground/guides.ts`

## A few rules

- Put things in the scene with `w.put("name", object)`, so people can find them by that name.
- Ask `w.inRiver(x, z)` before you put something anywhere, use `w.rand()` and never `Math.random()`, and pass depths through `w.zAt(z)` so it fits tall boxes too.
- Keep it light. `tests/weight.test.ts` counts how much is drawn and `npm run size` how much is loaded.
- No image or model files; everything is drawn from simple shapes.
- Words people see are plain, everyday words.
