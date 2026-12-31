# MeadowJS in Magento 2 and Adobe Commerce

## 1. Load the script

[Download `meadow.min.js`](https://dante-san.github.io/meadowjs/meadow.min.js) and put it in your theme:

```
app/design/frontend/<Vendor>/<theme>/web/js/meadow.min.js
```

Add it to the page's head in `app/design/frontend/<Vendor>/<theme>/Magento_Theme/layout/default_head_blocks.xml`:

```xml
<?xml version="1.0"?>
<page xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="urn:magento:framework:View/Layout/etc/page_configuration.xsd">
    <head>
        <script defer="" src="js/meadow.min.js"/>
    </head>
</page>
```

Then clear the cache, and in production mode put the static files in place again:

```bash
bin/magento setup:static-content:deploy
bin/magento cache:flush
```

Keeping the file in your theme means Magento's security policy already allows it. If you load it from another address, use `src_type="url"` and allow that address in a module's `etc/csp_whitelist.xml`.

## 2. Put a scene on a page

In a CMS block or page, use an HTML Code element (or the plain editor with the visual editor off):

```html
<div class="welcome-scene" data-meadow="riverside" data-mood="day"></div>
```

```css
.welcome-scene { height: 320px; }
```

## With RequireJS

MeadowJS works beside RequireJS as it is. To ask for it from your own module, add this to your theme's `requirejs-config.js`, and leave out step 1:

```js
var config = {
  paths: { meadow: "js/meadow.min" },
  shim: { meadow: { exports: "meadow" } },
};
```

```js
require(["meadow"], function (meadow) {
  meadow("#welcome", "riverside");
});
```
