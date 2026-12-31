# MeadowJS in React

```bash
npm install github:dante-san/meadowjs three
```

```jsx
import { useEffect, useRef } from "react";
import { meadow } from "meadowjs";

export function Scene({ preset = "meadow", mood = "day", children }) {
  const box = useRef(null);
  const scene = useRef(null);

  useEffect(() => {
    scene.current = meadow(box.current, { preset, mood });
    return () => scene.current.destroy();
  }, []);

  useEffect(() => scene.current.set({ preset, mood }), [preset, mood]);

  return (
    <div ref={box} style={{ height: 320 }}>
      {children}
    </div>
  );
}
```

In Next.js, put `"use client";` at the top of the file.

Vue, Svelte and the rest work the same way: call `meadow(box)` once the box is on the page, and `destroy()` when it goes.
