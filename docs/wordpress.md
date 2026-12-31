# MeadowJS in WordPress

## 1. Load the script

[Download `meadow.min.js`](https://dante-san.github.io/meadowjs/meadow.min.js) and put it in your child theme, in `js/`. Then add this to the child theme's `functions.php` (WordPress 6.3 or newer):

```php
add_action( 'wp_enqueue_scripts', function () {
	wp_enqueue_script(
		'meadow',
		get_stylesheet_directory_uri() . '/js/meadow.min.js',
		array(),
		'0.2.0',
		array( 'strategy' => 'defer' )
	);
} );
```

No access to the theme files? Any plugin that adds code to the page's head will do:

```html
<script src="https://dante-san.github.io/meadowjs/meadow.min.js" defer></script>
```

## 2. Put a scene on a page

In the editor, add a **Custom HTML** block:

```html
<div data-meadow="riverside" data-mood="day" style="height: 320px"></div>
```

Editors who may not add scripts can still do this. WordPress keeps `data-` words on a `div`.

## Behind a block you already have

Give a Group block an **HTML anchor** (block settings, Advanced), such as `welcome`. Then add this under the code from step 1, inside the same function:

```php
wp_add_inline_script( 'meadow', 'addEventListener("load", () => meadow("#welcome", "riverside"));' );
```

The words in the block stay on top. If you can't see the scene, the block has a background colour of its own: remove it.
