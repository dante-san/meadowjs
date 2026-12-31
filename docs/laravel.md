# MeadowJS in Laravel

## 1. Load the script

[Download `meadow.min.js`](https://dante-san.github.io/meadowjs/meadow.min.js) and put it in `public/js/`. Then add this to the `<head>` of your layout:

```blade
<script src="{{ asset('js/meadow.min.js') }}" defer></script>
```

## 2. Put a scene on a page

```blade
<header data-meadow="riverside" data-mood="day" style="height: 320px">
    <h1>{{ $title }}</h1>
</header>
```

## With Vite

```bash
npm install github:dante-san/meadowjs three
```

```js
// resources/js/app.js
import { meadow } from "meadowjs";

if (document.querySelector("#welcome")) meadow("#welcome", "riverside");
```

## With Livewire

Livewire rewrites parts of the page. Tell it to leave the scene alone, and start new scenes after a page change:

```blade
<div wire:ignore data-meadow="riverside" style="height: 320px"></div>
```

```js
document.addEventListener("livewire:navigated", () => window.meadow?.scan());
```
