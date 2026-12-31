# MeadowJS in Drupal

## 1. Load the script

[Download `meadow.min.js`](https://dante-san.github.io/meadowjs/meadow.min.js) and put it in your theme, in `js/`. In `THEME.libraries.yml`:

```yaml
meadow:
  version: 0.2.0
  js:
    js/meadow.min.js:
      minified: true
      attributes:
        defer: true
```

In `THEME.info.yml`, to have it on every page:

```yaml
libraries:
  - THEME/meadow
```

Clear the cache (`drush cr`).

## 2. Put a scene on a page

In a Twig template:

```twig
<div data-meadow="riverside" data-mood="day" style="height: 320px">
  {{ page.header }}
</div>
```

In a block or page text, use a text format that keeps `data-` words on a `div`, such as Full HTML.

## Content that arrives later

If parts of your page load by themselves (Views with Ajax, for example), start their scenes from a behaviour:

```js
Drupal.behaviors.meadow = {
  attach(context) {
    window.meadow?.scan(context);
  },
};
```
