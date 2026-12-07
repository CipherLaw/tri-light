// Browser check for tri-light. Run: node test/check.cjs  (needs Playwright with Chromium)
const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');
const fs = require('fs');
const crypto = require('crypto');

const url = 'file://' + path.join(__dirname, '..', 'index.html');
const attrs = async (page) => {
  await page.waitForTimeout(60); // media-query change events arrive a moment after emulateMedia
  return page.evaluate(() => {
    const r = document.documentElement;
    return [r.getAttribute('data-theme'), r.getAttribute('data-theme-choice'), String(r.getAttribute('data-contrast'))].join(' ');
  });
};
const pressed = async (page) => {
  await page.waitForTimeout(350); // a cross-fade applies the change a frame later and briefly holds clicks
  return page.evaluate(() =>
    [...document.querySelectorAll('.tri-light button')]
      .filter((b) => b.getAttribute('aria-pressed') === 'true')
      .map((b) => b.getAttribute('data-choice') || 'contrast')
      .join(',')
  );
};
const metaColor = (page) => page.evaluate(() => document.querySelector('meta[name="theme-color"]').content);

// WCAG contrast ratio between two hex colors.
function ratio(a, b) {
  const lum = (hex) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  // Follows the device, and keeps following it.
  let ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 900, height: 700 } });
  let page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  assert.strictEqual(await attrs(page), 'light system null');
  assert.strictEqual(await pressed(page), 'system');
  assert.strictEqual(await page.locator('.tri-light button').count(), 4);
  await page.emulateMedia({ colorScheme: 'dark' });
  assert.strictEqual(await attrs(page), 'dark system null');
  assert.strictEqual(await metaColor(page), '#101114');

  // A pick overrides the device and survives a reload in the same tab.
  await page.click('.tri-light button[data-choice="light"]');
  assert.strictEqual(await attrs(page), 'light light null');
  await page.reload();
  assert.strictEqual(await attrs(page), 'light light null');
  assert.strictEqual(await pressed(page), 'light');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  assert.strictEqual(await attrs(page), 'light light null', 'a pick ignores the device');

  // High contrast is a separate switch over either theme.
  await page.click('.tri-light button[data-contrast-toggle]');
  assert.strictEqual(await attrs(page), 'light light more');
  assert.strictEqual(await pressed(page), 'light,contrast');
  assert.strictEqual(await metaColor(page), '#FFFFFF');
  await page.click('.tri-light button[data-choice="dark"]');
  assert.strictEqual(await attrs(page), 'dark dark more');
  assert.strictEqual(await metaColor(page), '#000000');
  await page.reload();
  assert.strictEqual(await attrs(page), 'dark dark more');

  // Back to the device; the script API and the change event.
  await page.click('.tri-light button[data-choice="system"]');
  assert.strictEqual(await attrs(page), 'dark system more');
  await page.evaluate(() => window.triLight.setContrast(false));
  assert.strictEqual(await attrs(page), 'dark system null');
  assert.strictEqual(await page.textContent('#s-theme'), 'dark');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(__dirname, 'shot-dark.png') });
  await page.evaluate(() => { window.triLight.set('light'); window.triLight.setContrast(true); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(__dirname, 'shot-light-contrast.png') });

  // The demo has data-sync="tabs", so a new tab starts out matching the open one. Without it a new
  // tab starts from the device setting.
  const page2 = await ctx.newPage();
  await page2.goto(url);
  assert.strictEqual(await attrs(page2), 'light light more');
  await ctx.close();

  // A device that asks for more contrast starts in high contrast; a pick turns it off.
  ctx = await browser.newContext({ colorScheme: 'light', contrast: 'more', viewport: { width: 900, height: 700 } });
  page = await ctx.newPage();
  await page.goto(url);
  assert.strictEqual(await attrs(page), 'light system more');
  await page.click('.tri-light button[data-contrast-toggle]');
  assert.strictEqual(await attrs(page), 'light system null');
  await page.reload();
  assert.strictEqual(await attrs(page), 'light system null');
  await ctx.close();

  // Narrow screens: one theme button that cycles, plus contrast.
  ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 320, height: 600 } });
  page = await ctx.newPage();
  await page.goto(url);
  const visible = () => page.locator('.tri-light button:visible').count();
  assert.strictEqual(await visible(), 2);
  for (const want of ['light', 'dark', 'system']) {
    await page.click('.tri-light button[data-choice]:visible');
    assert.strictEqual(await pressed(page), want);
    assert.strictEqual(await visible(), 2);
  }
  await ctx.close();

  // tri-light.html, the written-out buttons, matches what the script builds.
  ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 900, height: 700 } });
  page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  const strip = (html) => html.replace(/aria-pressed="(true|false)"/g, '').replace(/\s+/g, ' ').replace(/> </g, '><').trim();
  const built = await page.evaluate(() => document.querySelector('[data-tri-light]').innerHTML);
  const written = fs.readFileSync(path.join(__dirname, '..', 'tri-light.html'), 'utf8');
  assert.ok(strip(written).includes(strip(built)), 'tri-light.html is out of step with tri-light.js');

  // Written-out buttons are left as they are, and look selected before the script has touched them.
  const fixture = 'file://' + path.join(__dirname, 'fixtures', 'static-local.html');
  await page.goto(fixture);
  assert.strictEqual(await page.locator('.tri-light button').count(), 4);
  assert.strictEqual(await attrs(page), 'dark system null');
  await page.evaluate(() => document.querySelectorAll('.tri-light button').forEach((b) => b.setAttribute('aria-pressed', 'false')));
  await page.waitForTimeout(300);
  const fills = await page.evaluate(() =>
    [...document.querySelectorAll('.tri-light button')].map((b) => getComputedStyle(b).backgroundColor !== 'rgba(0, 0, 0, 0)').join(',')
  );
  assert.strictEqual(fills, 'true,false,false,false', 'the selected look comes from the <html> attributes');

  // data-storage="local": a pick lasts in a new tab and reaches the tabs already open.
  const other = await ctx.newPage();
  await other.goto(fixture);
  await page.click('.tri-light button[data-choice="light"]');
  await page.click('.tri-light button[data-contrast-toggle]');
  assert.strictEqual(await attrs(other), 'light light more');
  assert.strictEqual(await pressed(other), 'light,contrast');
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('fixture-theme')), 'light');
  const third = await ctx.newPage();
  await third.goto(fixture);
  assert.strictEqual(await attrs(third), 'light light more');
  // Junk in storage is ignored.
  await third.evaluate(() => { localStorage.setItem('fixture-theme', '"><script>'); localStorage.setItem('fixture-contrast', 'x'); });
  await third.reload();
  assert.strictEqual(await attrs(third), 'dark system null');
  await ctx.close();

  // A browser with no matchMedia, and one that blocks storage, still gets working buttons.
  ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 900, height: 700 } });
  page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    delete window.matchMedia;
    window.matchMedia = undefined;
    Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('blocked'); } });
  });
  await page.goto(url);
  assert.strictEqual(await attrs(page), 'light system null');
  await page.click('.tri-light button[data-choice="dark"]');
  assert.strictEqual(await attrs(page), 'dark dark null');
  await page.click('.tri-light button[data-contrast-toggle]');
  assert.strictEqual(await attrs(page), 'dark dark more');
  // Loading the script a second time changes nothing.
  await page.addScriptTag({ url: 'file://' + path.join(__dirname, '..', 'tri-light.js') });
  assert.strictEqual(await attrs(page), 'dark dark more');
  assert.strictEqual(await page.locator('.tri-light button').count(), 4);
  await ctx.close();

  // Keyboard shortcuts, tab sync, the change event and the cross-fade (test/fixtures/features.html).
  const features = 'file://' + path.join(__dirname, 'fixtures', 'features.html');
  ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 900, height: 700 } });
  page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    window.fades = 0;
    const real = document.startViewTransition && document.startViewTransition.bind(document);
    if (real) document.startViewTransition = (cb) => { window.fades++; return real(cb); };
    window.seen = [];
    document.addEventListener('tri-light:change', (e) => window.seen.push(e.detail.source + ':' + e.detail.theme + ':' + e.detail.contrast));
  });
  await page.goto(features);
  const twin = await ctx.newPage();
  await twin.goto(features);
  await page.bringToFront();
  await page.keyboard.press('t');
  assert.strictEqual(await attrs(page), 'light light null');
  await page.keyboard.press('t');
  await page.waitForTimeout(400);
  assert.strictEqual(await attrs(page), 'dark dark null');
  await page.keyboard.press('c');
  await page.waitForTimeout(400);
  assert.strictEqual(await attrs(page), 'dark dark more');
  await page.keyboard.press('Control+t');
  await page.focus('#field');
  await page.keyboard.type('tc');
  assert.strictEqual(await attrs(page), 'dark dark more', 'keys typed in a field, or with Ctrl, are left alone');
  assert.strictEqual(await page.inputValue('#field'), 'tc');
  // The other tab followed, and keeps the pick for itself.
  assert.strictEqual(await attrs(twin), 'dark dark more');
  assert.strictEqual(await pressed(twin), 'dark,contrast');
  assert.strictEqual(await twin.evaluate(() => sessionStorage.getItem('features-theme') + ' ' + sessionStorage.getItem('features-contrast')), 'dark more');
  // A tab opened afterwards starts out matching the open tabs.
  const late = await ctx.newPage();
  await late.goto(features);
  assert.strictEqual(await attrs(late), 'dark dark more');
  assert.strictEqual(await late.evaluate(() => sessionStorage.getItem('features-theme')), 'dark');
  await late.close();
  // Events say what caused them, and onChange can be switched off.
  await page.evaluate(() => {
    window.heard = 0;
    window.off = window.triLight.onChange(() => window.heard++);
    window.triLight.set('light');
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.off(); window.triLight.setContrast(null); });
  await page.waitForTimeout(400);
  // Two changes at once are announced once, as the result.
  await page.evaluate(() => { window.triLight.set('dark'); window.triLight.set('system'); window.triLight.set('system'); });
  await page.waitForTimeout(400);
  assert.strictEqual(await attrs(page), 'light system null');
  assert.deepStrictEqual(await page.evaluate(() => window.seen),
    ['user:light:normal', 'user:dark:normal', 'user:dark:more', 'script:light:more', 'script:light:normal', 'script:light:normal']);
  assert.strictEqual(await page.evaluate(() => window.heard), 1);
  // Changes that altered the look faded (four single ones and the burst); light to light did not.
  assert.strictEqual(await page.evaluate(() => window.fades), 5);
  assert.strictEqual(await page.evaluate(() => document.documentElement.classList.contains('tri-light-fading')), false);
  await ctx.close();

  // No cross-fade for visitors who ask for reduced motion.
  ctx = await browser.newContext({ colorScheme: 'light', reducedMotion: 'reduce', viewport: { width: 900, height: 700 } });
  page = await ctx.newPage();
  await page.addInitScript(() => {
    window.fades = 0;
    const real = document.startViewTransition && document.startViewTransition.bind(document);
    if (real) document.startViewTransition = (cb) => { window.fades++; return real(cb); };
  });
  await page.goto(features);
  await page.click('.tri-light button[data-choice="dark"]');
  assert.strictEqual(await attrs(page), 'dark dark null');
  assert.strictEqual(await page.evaluate(() => window.fades), 0);
  await ctx.close();

  // Sizes and border can be set by variable, and data-fold="off" keeps all the buttons on narrow screens.
  ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 320, height: 600 } });
  page = await ctx.newPage();
  await page.goto(url);
  await page.evaluate(() => {
    const el = document.querySelector('.tri-light');
    el.setAttribute('data-fold', 'off');
    el.style.cssText = '--tl-size: 44px; --tl-icon: 20px; --tl-gap: 12px; --tl-border: rgb(1, 2, 3)';
  });
  assert.strictEqual(await page.locator('.tri-light button:visible').count(), 4);
  assert.strictEqual(await page.evaluate(() => {
    const b = document.querySelector('.tri-light button[data-choice="dark"]');
    const c = getComputedStyle(b);
    return [c.width, getComputedStyle(b.querySelector('svg')).width, getComputedStyle(b.parentNode).columnGap, c.borderTopColor].join(' ');
  }), '44px 20px 12px rgb(1, 2, 3)');
  await page.click('.tri-light button[data-choice="system"]');
  assert.strictEqual(await attrs(page), 'light system null', 'with folding off, pressing the selected button does not cycle');
  await ctx.close();

  // The copy-and-paste CDN lines in the README carry the hashes of the files as they are now.
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  for (const name of ['tri-light.js', 'tri-light.css']) {
    const sri = 'sha384-' + crypto.createHash('sha384').update(fs.readFileSync(path.join(__dirname, '..', name))).digest('base64');
    assert.ok(readme.includes(sri), `README.md needs the current hash for ${name}: ${sri}`);
  }
  const version = require('../package.json').version;
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'tri-light.js'), 'utf8').includes(`var VERSION = '${version}'`));
  assert.ok(readme.includes(`tri-light@v${version}/`), 'README.md CDN lines need the current version');
  await browser.close();

  assert.deepStrictEqual(errors, []);

  // The demo palette: text colors against the page and the panel.
  const looks = {
    light: { bg: '#F6F5F1', panel: '#FFFFFF', ink: '#16181D', muted: '#565B66', accent: '#0B57D0', min: 4.5 },
    dark: { bg: '#101114', panel: '#181A1F', ink: '#F2F2EE', muted: '#B4B8C2', accent: '#9CC0FF', min: 7 },
    'light contrast': { bg: '#FFFFFF', panel: '#FFFFFF', ink: '#000000', muted: '#2B2E36', accent: '#0A2F9E', min: 9 },
    'dark contrast': { bg: '#000000', panel: '#000000', ink: '#FFFFFF', muted: '#D8DBE2', accent: '#BCD2FF', min: 9 },
  };
  for (const [name, c] of Object.entries(looks)) {
    for (const text of ['ink', 'muted', 'accent']) {
      for (const ground of ['bg', 'panel']) {
        const r = ratio(c[text], c[ground]);
        console.log(`${name}: ${text} on ${ground} ${r.toFixed(2)}`);
        assert.ok(r >= c.min, `${name}: ${text} on ${ground} is ${r.toFixed(2)}, needs ${c.min}`);
      }
    }
  }
  console.log('All checks passed.');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
