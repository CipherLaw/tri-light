# tri-light

A small theme switch for websites: three round buttons for **match the device**, **light** and **dark**, plus a fourth that turns **high contrast** on or off over either theme.

- Follows the device's light or dark setting until the visitor picks otherwise, and keeps following it if the setting changes while the page is open.
- High contrast starts on when the device asks for more contrast (`prefers-contrast: more`), and can be switched by hand.
- Sets the theme before first paint, so a dark page never flashes light.
- A pick lasts for the browser tab by default. That can be changed to last longer, or not at all.
- On very narrow screens the three theme buttons fold into one that cycles.
- No dependencies and no build step. One script (about 3 KB gzipped) and one stylesheet.

Open `index.html` in a browser to try it.

## Setup

Copy `tri-light.js` and `tri-light.css` into your site, then:

```html
<head>
  <!-- In <head>, with no "defer" or "async", so the theme is set before first paint. -->
  <script src="/tri-light.js"></script>
  <link rel="stylesheet" href="/tri-light.css" />
</head>
<body>
  <!-- The buttons appear here. -->
  <div data-tri-light></div>
</body>
```

The script sets three attributes on the `<html>` element:

| Attribute | Values | Meaning |
| --- | --- | --- |
| `data-theme` | `light`, `dark` | The theme showing now. |
| `data-theme-choice` | `system`, `light`, `dark` | What the visitor picked. `system` means match the device. |
| `data-contrast` | `more`, or absent | Present when high contrast is on. |

## Your colors

tri-light does not color your page. Write one set of variables for each of the four looks:

```css
:root {
  --bg: #F6F5F1; --ink: #16181D; --muted: #565B66; --accent: #0B57D0;
}
/* Without JavaScript the page still follows the device. */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg: #101114; --ink: #F2F2EE; --muted: #B4B8C2; --accent: #9CC0FF;
  }
}
:root[data-theme="dark"] {
  --bg: #101114; --ink: #F2F2EE; --muted: #B4B8C2; --accent: #9CC0FF;
}
/* High contrast, over light and over dark. */
:root[data-contrast="more"] {
  --bg: #FFFFFF; --ink: #000000; --muted: #2B2E36; --accent: #0A2F9E;
}
:root[data-contrast="more"][data-theme="dark"] {
  --bg: #000000; --ink: #FFFFFF; --muted: #D8DBE2; --accent: #BCD2FF;
}

body { background: var(--bg); color: var(--ink); }
```

The high contrast rules come after the dark rules on purpose, so they win when both apply.

As a guide for picking colors: in the demo, every text color has at least 4.5 to 1 contrast in light (WCAG AA), 7 to 1 in dark (WCAG AAA) and 9 to 1 in high contrast. `test/check.cjs` checks those numbers.

### Button colors

The buttons read four variables. Left unset, they use the browser's own colors for the current theme.

```css
.tri-light {
  --tl-ink: var(--ink);       /* hover color, and the fill of the selected button */
  --tl-bg: var(--bg);         /* icon color on the selected button */
  --tl-muted: var(--muted);   /* icon color at rest */
  --tl-accent: var(--accent); /* keyboard focus ring */
}
```

## Options

Options are `data-` attributes on the script tag.

| Attribute | Default | Meaning |
| --- | --- | --- |
| `data-storage` | `session` | Where a pick is kept. `session` lasts for the browser tab, `local` lasts until the visitor picks "match the device" again, `none` lasts until the page is left. |
| `data-key` | `tri-light` | Prefix for the storage keys (`tri-light-theme` and `tri-light-contrast`). |
| `data-color-light`, `data-color-dark` | none | Colors for `<meta name="theme-color">`, which tints the browser's bars on phones. |
| `data-color-light-contrast`, `data-color-dark-contrast` | none | The same, for high contrast. |
| `data-cycle-below` | `340` | Width in pixels at or below which the three theme buttons fold into one. If you change it, change the matching media query at the bottom of `tri-light.css` too. |

```html
<script src="/tri-light.js" data-storage="local" data-color-light="#F6F5F1" data-color-dark="#101114"></script>
```

## Labels and your own markup

The button labels are English by default. Change them on the element:

```html
<div data-tri-light
  data-label-group="Apparence"
  data-label-system="Comme l'appareil"
  data-label-light="Clair"
  data-label-dark="Sombre"
  data-label-contrast="Contraste élevé"></div>
```

Or write the buttons yourself. An element that already holds buttons is left as it is; the script only wires them up. Theme buttons need `data-choice`, and the contrast button needs `data-contrast-toggle`:

```html
<div class="tri-light" role="group" aria-label="Appearance">
  <button type="button" data-choice="system" aria-pressed="false">Device</button>
  <button type="button" data-choice="light" aria-pressed="false">Light</button>
  <button type="button" data-choice="dark" aria-pressed="false">Dark</button>
  <button type="button" data-contrast-toggle aria-pressed="false">High contrast</button>
</div>
```

The script keeps `aria-pressed` up to date, so screen readers announce which choice is selected.

## From a script

```js
triLight.get();              // { choice: 'system', theme: 'dark', contrast: 'normal' }
triLight.set('dark');        // 'system', 'light' or 'dark'
triLight.setContrast(true);  // true or false; null goes back to following the device
triLight.mount();            // fill any <div data-tri-light> added after the page loaded

document.addEventListener('tri-light:change', (event) => {
  console.log(event.detail); // same shape as triLight.get()
});
```

## Checks

`node test/check.cjs` drives the demo page in Chromium with [Playwright](https://playwright.dev) and checks the behavior and the demo colors.

## Where it came from

tri-light was pulled out of [cipher.fail](https://cipher.fail/), where it is the appearance control at the top right.

## License

MIT. See [LICENSE](LICENSE).
