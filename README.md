# tri-light

A small theme switch for websites: three round buttons for **match the device**, **light** and **dark**, plus a fourth that turns **high contrast** on or off over either theme.

- Follows the device's light or dark setting until the visitor picks otherwise, and keeps following it if the setting changes while the page is open.
- High contrast starts on when the device asks for more contrast (`prefers-contrast: more`), and can be switched by hand.
- Sets the theme before first paint, so a dark page never flashes light.
- A pick lasts for the browser tab by default. That can be changed to last longer, or not at all.
- On very narrow screens the three theme buttons fold into one that cycles.
- Optional extras: a short cross-fade, keyboard shortcuts, and syncing between open tabs.
- Tells your page about every change, so charts, maps or code highlighting can redraw to match.
- No dependencies and no build step. One script (under 5 KB gzipped) and one stylesheet.

Try the [live demo](https://cipherlaw.github.io/tri-light/), or open `index.html` in a browser.

## Install

Pick one.

**Copy the files.** Take `tri-light.js` and `tri-light.css` from a [tagged release](https://github.com/CipherLaw/tri-light/tags) and serve them from your own site. This is the safest choice, since nothing outside your site can change them.

**From a CDN.** These lines load version 1.2.1 from jsDelivr. The `integrity` hashes make the browser refuse the files if they are ever different from this release.

```html
<script src="https://cdn.jsdelivr.net/gh/CipherLaw/tri-light@v1.2.1/tri-light.js" integrity="sha384-HH9mquUhuwbYK3RWIrdGEgWaSG3ToCVAu9R/+pinFJMP7HEryfcxrUFvg8638AeU" crossorigin="anonymous"></script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/CipherLaw/tri-light@v1.2.1/tri-light.css" integrity="sha384-GMgAEhArcLFoJMVNx+/a3YPXO/AowB3mw6zJ71FhMePTQ17y7UMA385k1gktRy/d" crossorigin="anonymous" />
```

**With npm.** `npm install tri-light`, then copy or bundle `node_modules/tri-light/tri-light.js` and `tri-light.css`. TypeScript types are included. The script still belongs in `<head>` as a plain script, so it runs before first paint; importing it into a bundle that loads later brings back the flash it is there to prevent.

## Setup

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

### Size, spacing and border

The buttons are 30 pixels across with 16 pixel icons, larger on touch screens and phones. To choose your own, set `--tl-size`, `--tl-icon` and `--tl-gap`. `--tl-border` sets the border color at rest.

```css
.tri-light { --tl-size: 36px; --tl-icon: 18px; --tl-gap: 10px; --tl-border: var(--line); }
```

### Fewer buttons

If your site has no high contrast colors, write the buttons out yourself (see below) and leave out the contrast button. To keep all the theme buttons showing on the narrowest screens, add `data-fold="off"` to the element.

## Options

Options are `data-` attributes on the script tag.

| Attribute | Default | Meaning |
| --- | --- | --- |
| `data-storage` | `session` | Where a pick is kept. `session` lasts for the browser tab, `local` lasts until the visitor picks "match the device" again, `none` lasts until the page is left. |
| `data-key` | `tri-light` | Prefix for the storage keys (`tri-light-theme` and `tri-light-contrast`). |
| `data-color-light`, `data-color-dark` | none | Colors for `<meta name="theme-color">`, which tints the browser's bars on phones. |
| `data-color-light-contrast`, `data-color-dark-contrast` | none | The same, for high contrast. |
| `data-transition` | none | `fade` cross-fades the page for a quarter of a second or less when the visitor changes the look. It uses the browser's View Transitions, does nothing in browsers without them, and is skipped for visitors who ask for reduced motion. |
| `data-sync` | none | `tabs` makes a pick in one tab reach the other open tabs of your site. A tab opened afterwards starts out matching them. Not needed with `data-storage="local"`, where tabs already share one pick. |
| `data-shortcut-theme` | none | A key, such as `t`, that steps through device, light and dark. |
| `data-shortcut-contrast` | none | A key, such as `c`, that switches high contrast. |
| `data-cycle-below` | `340` | Width in pixels at or below which the three theme buttons fold into one. If you change it, change the matching media query at the bottom of `tri-light.css` too. |

```html
<script src="/tri-light.js" data-storage="local" data-color-light="#F6F5F1" data-color-dark="#101114"></script>
```

The shortcut keys are off unless you set them. They are ignored while the visitor is typing in a field and when Ctrl, Alt or Cmd is held. Single-key shortcuts can get in the way of speech input, so WCAG 2.1.4 asks that visitors be able to turn them off or change them; offer that if you switch them on.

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

### Buttons in your HTML

`<div data-tri-light></div>` is filled in when the page has loaded, so on a slow page the buttons can appear a moment after the rest. To have them there from the first paint, paste the contents of `tri-light.html` into your page in its place, or include that file from your site generator. It is the same four buttons, written out. The selected look comes from the attributes on `<html>`, so it is right from the first paint too.

You can also write your own buttons. An element that already holds buttons is left as it is; the script only wires them up. Theme buttons need `data-choice`, and the contrast button needs `data-contrast-toggle`:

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
triLight.version;            // '1.2.1'

// Redraw anything that does not follow CSS on its own, such as a chart or a map.
const stop = triLight.onChange((now) => {
  chart.setTheme(now.theme);  // now is { choice, theme, contrast, source }
});
stop();                       // stop listening

// The same thing as a DOM event.
document.addEventListener('tri-light:change', (event) => {
  console.log(event.detail);
});
```

`source` says what caused the change: `user` (a button or a shortcut key), `script` (`triLight.set` and `triLight.setContrast`), `device` (the device's setting changed) or `tabs` (a pick made in another tab).

## Content Security Policy

tri-light adds no inline styles and loads nothing from the network, so it works under `style-src 'self'` and `script-src 'self'`. If you paste the script inline to save a request, allow it by hash or nonce in the usual way; options still go on that `<script>` tag as `data-` attributes. Under Trusted Types, use the written-out buttons from `tri-light.html`, because filling an empty `<div data-tri-light>` sets `innerHTML`.

## What it does when things go wrong

- Storage blocked or full: the buttons still work, and the pick lasts until the page is left.
- Unexpected values in storage: ignored.
- No `matchMedia`: treated as a light device with no contrast setting.
- No JavaScript: your `prefers-color-scheme` rule still follows the device. The buttons do nothing, so you may want to hide them with a `<noscript>` style.
- Script loaded twice: the first copy stays in charge.
- A page brought back with the Back button picks up a choice made on a later page.
- With `data-storage="local"`, a pick in one tab reaches the other open tabs.
- Windows contrast themes (`forced-colors`): the selected buttons use the system highlight colors.

## Releases

Releases are tagged (`v1.0.0`, `v1.2.1` and so on) and `triLight.version` reports the one in use. Copy the files from a tag, or pin a tag or commit if you fetch them in a build. Do not load them from this repository at run time.

## Checks

`npm install`, then `npm test`, drives the demo page in Chromium with [Playwright](https://playwright.dev) and checks the behavior and the demo colors.

## Where it came from

tri-light was pulled out of [cipher.fail](https://cipher.fail/), where it is the appearance control at the top right.

## License

MIT. See [LICENSE](LICENSE).
