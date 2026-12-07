/*! tri-light: a theme switch that follows the device, with light, dark and high contrast. MIT license. */
(function () {
  'use strict';

  // Loaded twice (for example once inline and once from a file): the first copy stays in charge.
  if (window.triLight) return;
  var VERSION = '1.2.1';

  // Load this file with a plain <script src> in <head>, with no "defer" or "async", so the theme is set
  // before the first paint and a dark page never flashes light.
  // document.currentScript is missing when the file is loaded as a module, so fall back to finding the tag.
  var script = document.currentScript || document.querySelector('script[data-tri-light-options], script[src*="tri-light"]');
  var opts = (script && script.dataset) || {};
  var root = document.documentElement;

  // Where a pick is kept: "session" (the default; lasts for the browser tab), "local" (lasts until the
  // visitor picks "match the device" again) or "none" (lasts until the page is left).
  var store = null;
  try {
    if (opts.storage === 'local') store = window.localStorage;
    else if (opts.storage !== 'none') store = window.sessionStorage;
  } catch (e) {}
  var prefix = opts.key || 'tri-light';
  var THEME_KEY = prefix + '-theme';
  var CONTRAST_KEY = prefix + '-contrast';

  function read(key) {
    try { return store ? store.getItem(key) : null; } catch (e) { return null; }
  }
  function write(key, value) {
    try {
      if (!store) return;
      if (value === null) store.removeItem(key);
      else store.setItem(key, value);
    } catch (e) {}
  }

  // A browser without matchMedia, or one that rejects a query, is treated as a light device with no
  // contrast setting. The buttons still work.
  function media(query) {
    try {
      var list = window.matchMedia(query);
      if (list) return list;
    } catch (e) {}
    return { matches: false };
  }
  var darkQuery = media('(prefers-color-scheme: dark)');
  var contrastQuery = media('(prefers-contrast: more)');
  // At this width and below, tri-light.css shows only the selected one of the three theme buttons.
  var calmQuery = media('(prefers-reduced-motion: reduce)');
  var narrowQuery = media('(max-width: ' + (parseInt(opts.cycleBelow, 10) || 340) + 'px)');

  // The visitor's picks. "system" follows the device's light or dark setting. For contrast, null follows
  // the device's "increase contrast" setting, and "more" or "normal" is a pick. Anything else found in
  // storage is ignored.
  var choice, contrastChoice;
  function load() {
    choice = read(THEME_KEY);
    if (choice !== 'light' && choice !== 'dark') choice = 'system';
    contrastChoice = read(CONTRAST_KEY);
    if (contrastChoice !== 'more' && contrastChoice !== 'normal') contrastChoice = null;
  }
  load();

  function theme() {
    return choice === 'system' ? (darkQuery.matches ? 'dark' : 'light') : choice;
  }
  function highContrast() {
    return contrastChoice === 'more' || (contrastChoice === null && contrastQuery.matches);
  }
  function state() {
    return { choice: choice, theme: theme(), contrast: highContrast() ? 'more' : 'normal' };
  }

  // Optional colors for <meta name="theme-color">, which tints the browser's own bars on phones. Set them
  // with data-color-light, data-color-dark, data-color-light-contrast and data-color-dark-contrast.
  function themeColor(now) {
    var plain = now.theme === 'dark' ? opts.colorDark : opts.colorLight;
    var strong = now.theme === 'dark' ? opts.colorDarkContrast : opts.colorLightContrast;
    return (now.contrast === 'more' && strong) || plain || null;
  }

  function apply() {
    var now = state();
    root.setAttribute('data-theme', now.theme);
    root.setAttribute('data-theme-choice', now.choice);
    if (now.contrast === 'more') root.setAttribute('data-contrast', 'more');
    else root.removeAttribute('data-contrast');

    var color = themeColor(now);
    if (color) {
      var meta = document.querySelector('meta[name="theme-color"]');
      if (!meta && document.head) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'theme-color');
        document.head.appendChild(meta);
      }
      if (meta) meta.setAttribute('content', color);
    }

    // Exactly one of the three theme buttons is selected: the visitor's pick, which is "system" until
    // they choose otherwise. The contrast button is a separate on and off switch.
    var buttons = document.querySelectorAll('.tri-light button[data-choice]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', String(buttons[i].getAttribute('data-choice') === now.choice));
    }
    var toggles = document.querySelectorAll('.tri-light button[data-contrast-toggle]');
    for (var j = 0; j < toggles.length; j++) {
      toggles[j].setAttribute('aria-pressed', String(now.contrast === 'more'));
    }
    return now;
  }

  // Tells the page about a change, so charts, maps or code highlighting can redraw to match:
  //   document.addEventListener('tri-light:change', function (event) { event.detail.theme ... });
  // detail.source says what caused it: "user" (a button or shortcut), "script" (triLight.set and
  // triLight.setContrast), "device" (the device's setting changed) or "tabs" (a pick in another tab).
  function announce(now, source) {
    now.source = source;
    var event;
    try {
      event = new CustomEvent('tri-light:change', { detail: now });
    } catch (e) {
      return;
    }
    document.dispatchEvent(event);
  }

  // Shows the current picks and announces them. With data-transition="fade", a change the visitor made
  // cross-fades where the browser has View Transitions, unless they have asked for reduced motion.
  var shown = null;
  var told = null;
  var fading = 0;
  function commit(source) {
    var next = state();
    var visible = !shown || shown.theme !== next.theme || shown.contrast !== next.contrast;
    var ran = false;
    // A cross-fade starts a frame later, so two changes in quick succession can land together: the
    // page then hears about the result once.
    var run = function () {
      ran = true;
      shown = apply();
      var mark = shown.choice + ' ' + shown.theme + ' ' + shown.contrast;
      if (mark === told) return;
      told = mark;
      announce(state(), source);
    };
    var fade = opts.transition === 'fade' && visible && (source === 'user' || source === 'script') &&
      typeof document.startViewTransition === 'function' && !calmQuery.matches && !document.hidden;
    if (!fade) return run();
    try {
      // tri-light.css shortens the cross-fade while this class is on <html>.
      root.classList.add('tri-light-fading');
      fading++;
      var done = function () { if (--fading < 1) { fading = 0; root.classList.remove('tri-light-fading'); } };
      var transition = document.startViewTransition(run);
      transition.finished.then(done, done);
      // A newer change skips this cross-fade, which rejects "ready". That is expected, so keep it quiet.
      if (transition.ready) transition.ready.then(null, function () {});
    } catch (e) {
      fading = 0;
      root.classList.remove('tri-light-fading');
      if (!ran) run();
    }
  }

  // data-sync="tabs": a pick in one tab reaches the other open tabs of the site, even though each tab
  // keeps its own pick. A tab opened later asks the open tabs for their pick, so it starts out matching
  // them. (With data-storage="local" the tabs already share one pick.)
  var channel = null;
  try {
    if (opts.sync === 'tabs' && opts.storage !== 'local' && window.BroadcastChannel) {
      channel = new BroadcastChannel(prefix + '-sync');
      channel.onmessage = function (event) {
        var data = event.data || {};
        if (data.ask === true) {
          // A tab that just opened wants to know. Only a tab with a pick answers.
          if (choice !== 'system' || contrastChoice !== null) share();
          return;
        }
        if (data.choice !== 'light' && data.choice !== 'dark' && data.choice !== 'system') return;
        if (data.contrast !== 'more' && data.contrast !== 'normal' && data.contrast !== null) return;
        choice = data.choice;
        contrastChoice = data.contrast;
        write(THEME_KEY, choice === 'system' ? null : choice);
        write(CONTRAST_KEY, contrastChoice);
        commit('tabs');
      };
      if (choice === 'system' && contrastChoice === null) channel.postMessage({ ask: true });
    }
  } catch (e) {
    channel = null;
  }
  function share() {
    try {
      if (channel) channel.postMessage({ choice: choice, contrast: contrastChoice });
    } catch (e) {}
  }

  function setChoice(next, source) {
    if (next !== 'light' && next !== 'dark' && next !== 'system') return;
    choice = next;
    write(THEME_KEY, next === 'system' ? null : next);
    share();
    commit(source === 'user' ? 'user' : 'script');
  }

  // true or false is a pick; null goes back to following the device.
  function setContrast(more, source) {
    contrastChoice = more === null || more === undefined ? null : more ? 'more' : 'normal';
    write(CONTRAST_KEY, contrastChoice);
    share();
    commit(source === 'user' ? 'user' : 'script');
  }
  var NEXT = { system: 'light', light: 'dark', dark: 'system' };

  var ICONS = {
    system:
      '<rect x="2.6" y="3.6" width="14.8" height="9.8" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<path d="M7.2 16.8h5.6M10 13.6v3.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    light:
      '<circle cx="10" cy="10" r="3.6" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<path d="M10 2.2v2M10 15.8v2M2.2 10h2M15.8 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    dark:
      '<path d="M12 3a7 7 0 1 0 5 11.9A5.6 5.6 0 0 1 12 3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    contrast:
      '<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor"/>'
  };
  var LABELS = { system: 'Match the device', light: 'Light', dark: 'Dark', contrast: 'High contrast' };

  function button(name, attribute, label) {
    return (
      '<button type="button" ' + attribute + ' aria-pressed="false" aria-label="' + label + '" title="' + label + '">' +
      '<svg viewBox="0 0 20 20" aria-hidden="true">' + ICONS[name] + '</svg></button>'
    );
  }
  function escapeAttribute(text) {
    return String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  // Fills every empty <div data-tri-light></div> with the four buttons. An element that already holds
  // buttons is left alone, so you can write your own markup. Labels can be changed with data-label-system,
  // data-label-light, data-label-dark, data-label-contrast and data-label-group on the element.
  function mount() {
    var holders = document.querySelectorAll('[data-tri-light]');
    for (var i = 0; i < holders.length; i++) {
      var el = holders[i];
      el.classList.add('tri-light');
      if (el.querySelector('button')) continue;
      var d = el.dataset;
      if (!el.hasAttribute('role')) el.setAttribute('role', 'group');
      if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', d.labelGroup || 'Appearance');
      el.innerHTML =
        button('system', 'data-choice="system"', escapeAttribute(d.labelSystem || LABELS.system)) +
        button('light', 'data-choice="light"', escapeAttribute(d.labelLight || LABELS.light)) +
        button('dark', 'data-choice="dark"', escapeAttribute(d.labelDark || LABELS.dark)) +
        button('contrast', 'data-contrast-toggle', escapeAttribute(d.labelContrast || LABELS.contrast));
    }
    apply();
  }

  // One listener for every switch on the page, including any added later.
  document.addEventListener('click', function (event) {
    var target = event.target;
    var pressed = target && target.closest ? target.closest('.tri-light button') : null;
    if (!pressed) return;
    if (pressed.hasAttribute('data-contrast-toggle')) {
      setContrast(!highContrast(), 'user');
      return;
    }
    var next = pressed.getAttribute('data-choice');
    if (!next) return;
    // On the narrowest screens only the selected theme button shows, so pressing it moves to the next one.
    var holder = pressed.closest('.tri-light');
    var folds = !holder || holder.getAttribute('data-fold') !== 'off';
    if (next === choice && folds && narrowQuery.matches) next = NEXT[next];
    setChoice(next, 'user');
  });

  // Optional keys: data-shortcut-theme="t" steps through device, light and dark, and
  // data-shortcut-contrast="c" switches high contrast. Off unless set. Ignored while typing in a field,
  // and when Ctrl, Alt or Cmd is held.
  var themeKey = (opts.shortcutTheme || '').toLowerCase();
  var contrastKey = (opts.shortcutContrast || '').toLowerCase();
  if (themeKey || contrastKey) {
    document.addEventListener('keydown', function (event) {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      var el = event.target;
      if (el && el.nodeType === 1 && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName))) return;
      var key = (event.key || '').toLowerCase();
      if (!key) return;
      if (key === themeKey) setChoice(NEXT[choice], 'user');
      else if (key === contrastKey) setContrast(!highContrast(), 'user');
    });
  }

  function watch(query, relevant) {
    var onChange = function () { if (relevant()) commit('device'); };
    if (query.addEventListener) query.addEventListener('change', onChange);
    else if (query.addListener) query.addListener(onChange);
  }
  // Keep following the device while the visitor has not picked otherwise.
  watch(darkQuery, function () { return choice === 'system'; });
  watch(contrastQuery, function () { return contrastChoice === null; });

  // A page brought back by the Back button is shown as it was left, so pick up a choice made since.
  window.addEventListener('pageshow', function (event) {
    if (!event.persisted || !store) return;
    load();
    shown = apply();
  });
  // With data-storage="local", a pick in one tab reaches the other open tabs.
  window.addEventListener('storage', function (event) {
    if (!store || event.storageArea !== store) return;
    if (event.key !== null && event.key !== THEME_KEY && event.key !== CONTRAST_KEY) return;
    load();
    commit('tabs');
  });

  shown = apply();
  told = shown.choice + ' ' + shown.theme + ' ' + shown.contrast;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();

  window.triLight = {
    version: VERSION,
    get: state,
    set: function (next) { setChoice(next); },
    setContrast: function (more) { setContrast(more); },
    // triLight.onChange(function (now) { ... }) calls back on every change and returns a function that stops it.
    onChange: function (listener) {
      var handler = function (event) { listener(event.detail); };
      document.addEventListener('tri-light:change', handler);
      return function () { document.removeEventListener('tri-light:change', handler); };
    },
    mount: mount
  };
})();
