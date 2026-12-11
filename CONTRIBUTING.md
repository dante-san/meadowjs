# Helping out

```bash
npm install
npm run dev        # the playground, at http://localhost:5180
npm test           # quick checks of the layout and the settings
npm run test:page  # checks in a real browser, with pictures
```

## Where things are

- `src/vrindavan.ts`: the `vrindavan()` call: the canvas, moving and pausing, following the page
- `src/options.ts`: the words people can use, and the ready-made scenes
- `src/scene.ts`: puts the parts of a scene together
- `src/parts/`: one file per part (river, trees, animals…): where its things go and how they move
- `src/things/`: the shapes themselves: a cow, a palm tree, the temple

## Adding something new, like a tree or an animal

1. Make its shape in `src/things/`.
2. Place and move it in the part it belongs to in `src/parts/`. Ask `w.inRiver(x, z)` before you put it anywhere, use `w.rand()` and never `Math.random()`, and pass depths through `w.zAt(z)` so it fits tall boxes too.
3. Give it a count in `src/options.ts`.
4. Look at it in the playground at every size, then run `npx playwright test --update-snapshots` and check the new pictures before you commit them.

Please keep it small: `npm run build && npm run size` must pass. No image or model files; everything is drawn from simple shapes.
