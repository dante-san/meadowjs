# Say what you want to see

Write it in plain words, and it is in your scene. No code:

```html
<div data-meadow="riverside" data-mood="day"
     data-add="a big red house on the left, 3 sheep, a windmill far right"
     style="height: 360px"></div>
```

Put a comma between things. That is the only rule. Try it in the [playground](https://dante-san.github.io/meadowjs/playground.html), where you see it as you type. The same as one whole page: [examples/plain-words.html](../examples/plain-words.html).

## The words it knows

| | You can say |
| --- | --- |
| **Buildings** | `house`, `hut`, `windmill`, `bridge`, `fence`, `well`, `temple` |
| **Animals** | `cow`, `deer`, `peacock`, `sheep`, `rabbit`; `duck`, `egret`, `bird`, `butterfly` |
| **Trees and stones** | `mango`, `palm`, `banana`, `kadamba`, `ashoka`, `pine`, `bush`, or just `tree`; `rocks` |
| **Water** | `river`, `boat`, `lotus` |
| **How many** | `a`, `two`, `3`, `some`, `many`, `a dozen` |
| **How big** | `tiny`, `small`, `big`, `huge` |
| **Colour** | `red`, `light blue`, `white`, `gold`, `#c98b5a` and every other colour name of the web |
| **From left to right** | `far left`, `left`, `middle`, `right`, `far right` |
| **Near or far** | `front`, `back`, `far away` |

Many other words for the same thing work too: `cottage`, `stones`, `bunny`, `lamb`. Small words such as `the`, `on` and `near` change nothing, so write the way you speak.

What you leave out is chosen for you: `a house` finds a free, dry place by itself. A bridge goes across the river, and brings a river if there is none. So do ducks and a boat.

It is a list of words, not a clever computer that understands everything. `A house with a red roof` is too much for it. A word it doesn't know is left out, and the browser console says which one. It never breaks your page.

## With a little JavaScript

The same words, in a scene that is already there:

```js
const scene = meadow("#header");

scene.add("a small blue house on the right");
scene.add("5 sheep near the front, 2 rabbits");
```

What you add can be changed at once, or found again later:

```js
scene.add("a windmill on the right").size("huge").on("click", (mill) => mill.jump());
scene.find("sheep").color("gold");
scene.find("house").place("far left");
```

Or say it when the scene starts: `meadow("#header", { add: "a hut, 2 cows" })`. With `scene.set({ add: "a well" })` the new words take the place of those.

Your own things work in words too, as soon as you have built them. That, and everything else you can do with a scene, is in [Change anything](change-anything.md).
