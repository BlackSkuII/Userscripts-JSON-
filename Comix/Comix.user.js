// ==UserScript==
// @name         Comix+++
// @namespace    https://github.com/BlackSkuII
// @version      7.8
// @description  AMOLED purple theme, rounded zoom controls, History button, 5×6 bookmarks grid, chapter progress colors, reader keyboard shortcuts, arrow-key page navigation with smart npager fallback (all pages, SPA-safe), content preferences, ad/popup/redirect blocker, side-column cleanup (no Top Uploaders/Latest Posts/Reviews/Comments; PWA promo kept), and Recommendations above Featured in collections on title pages — for comix.li / comix.st / comix.ws
// @author       BlackSkull
// @include      /^https:\/\/comix\.(to|info|li|st|ws)\/.*/
// @grant        none
// @updateURL    https://github.com/BlackSkuII/Userscripts-JSON-/raw/refs/heads/main/Comix/Comix.user.js
// @downloadURL  https://github.com/BlackSkuII/Userscripts-JSON-/raw/refs/heads/main/Comix/Comix.user.js
// @run-at       document-start
// @noframes
// ==/UserScript==

(function () {
  'use strict';
    const FEATURES = {
        css: true,
        historyButton: true,
        cardReorder: true,
        chapterKeys: true,
        bookmarkNav: true,
        progressColors: true,
        contentPrefs: true, // CONTENT FILTER=Pornographic + block Boy Love & Tragedy
    };
  /* ------------------------------------------------------------------ *
   *  Config
   * ------------------------------------------------------------------ */
  const CFG = {
    accent:        '#a855f7',              // purple accent
    accent2:       '#c084fc',              // lighter purple for hovers
    accentInk:     '#160826',              // dark ink on accent fills
    progress: {
      none:    '#a855f7',                 // no chapters viewed  → purple
      partial: '#ef4444',                 // partially read       → red
      full:    '#22c55e',                 // fully read           → green
      over:    '#f59e0b',                 // viewed > total       → gold
    },
    blockedGenres: [8, 29],                // 8 = Boy Love, 29 = Tragedy
    contentRatings: ['safe', 'suggestive', 'erotica', 'pornographic'],
    historyIcon: '𖤘',                      // U+16918 BAMUM LETTER PHASE-D NDON
    historyHref: '/user?tab=titles&page=1',
    sessionKey: 'cxplus.prefsApplied',
  };

  // Real chapter URLs look like /title/<slug>/<id>-chapter-<n> (e.g.
  // /title/5zdzz-.../8352136-chapter-42.1?cm_id=…) — there is no /chapter/
  // path segment. Title pages are only two segments deep, so they never match.
  const isReader = () => /^\/title\/[^/]+\/\d+-chapter-/.test(location.pathname);

  /* ------------------------------------------------------------------ *
   *  1. Custom CSS — AMOLED purple dark mode + layout tweaks
   * ------------------------------------------------------------------ */
  const AMOLED_CSS = `
:root, html[data-theme="main"], html[data-theme="dark"], html[data-theme="light"] {
  --bg:            #000000   !important;
  --bg-rgb:        0 0 0     !important;
  --bg-2:          #000000   !important;
  --bg-2-rgb:      0 0 0     !important;
  --surface:       #0a0a0a   !important;
  --surface-rgb:   10 10 10  !important;
  --surface-2:     #141414   !important;
  --surface-2-rgb: 20 20 20  !important;
  --surface-3:     #1e1e1e   !important;
  --surface-3-rgb: 30 30 30  !important;
  --reader-bg:     #000000   !important;
  --text-emphasis: #f5f0ff   !important;
  --text:          #e6e0f5   !important;
  --text-2:        #a89ec0   !important;
  --text-3:        #7d7395   !important;
  --text-4:        #564e6b   !important;
  --accent:        ${CFG.accent}  !important;
  --accent-rgb:    168 85 247  !important;
  --accent-2:      ${CFG.accent2} !important;
  --accent-2-rgb:  192 132 252 !important;
  --accent-ink:    ${CFG.accentInk} !important;
  --border:        transparent !important;
  --border-2:      #1f1b29  !important;
}

/* --- Reader zoom buttons: rounded + purple tint --- */
.rpage-zoom__btn, .rpage-floatctl__btn {
  border-radius: 999px !important;
}
.rpage-zoom__btn:not(:disabled) {
  background: rgba(168, 85, 247, .14) !important;
  color: var(--accent-2) !important;
  transition: background .15s ease, color .15s ease, transform .15s ease;
}
.rpage-zoom__btn:not(:disabled):hover {
  background: rgba(168, 85, 247, .32) !important;
  color: #ffffff !important;
  transform: translateY(-1px);
}
.rpage-zoom__btn:not(:disabled):active {
  transform: translateY(0);
}

/* --- Desktop grids: 5 columns --- */
@media (min-width: 1181px) {
  .list-grid--cards { grid-template-columns: repeat(5, 1fr) !important; }
  .grid-updates     { grid-template-columns: repeat(5, 1fr) !important; }
}

/* --- Reader title (chapter-ending block) --- */
.rpage-chap-ending__title {
  font-size: var(--text-xl) !important;
  max-width: min(640px, 100%);
}
.rpage-chap-ending__info { max-width: 100%; }

/* --- Mobile: hide Settings, Browse, notification bell, announcements --- */
@media (max-width: 760px) {
  .topnav__right > .settings,
  .topnav__right > .browse,
  .topnav__right > .notifbell,
  aside.announce {
    display: none !important;
  }
}

/* --- History button look --- */
.cxplus-history {
  display: inline-flex; align-items: center; justify-content: center;
  width: 34px; height: 34px; border-radius: var(--radius);
  color: var(--text-2); text-decoration: none; font-size: 19px; line-height: 1;
  background: transparent; cursor: pointer; user-select: none;
  transition: background .12s ease, color .12s ease;
}
.cxplus-history:hover { background: var(--surface-2); color: var(--accent); }
@media (max-width: 760px) { .cxplus-history { width: 30px; height: 30px; font-size: 17px; } }

/* --- Bookmarks grid: exactly 5 columns × 6 rows (server sends 30 titles/page,
   compact cards at minmax(150px,1fr) would drift 2–7 wide on large screens) --- */
.ugrid { grid-template-columns: repeat(5, minmax(0, 1fr)) !important; }
@media (max-width: 760px) {
  .ugrid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
}

/* --- Chapter progress colors (span-level fallback; JS adds data attr) --- */
.card__ch[data-cxplus="none"]    { color: ${CFG.progress.none}    !important; }
.card__ch[data-cxplus="partial"] { color: ${CFG.progress.partial} !important; }
.card__ch[data-cxplus="full"]    { color: ${CFG.progress.full}    !important; }
.card__ch[data-cxplus="over"]    { color: ${CFG.progress.over}    !important; }

/* ------------------------------------------------------------------ *
 *  8. Ad blocker — hide sponsor banners, promo panels, analytics
 * ------------------------------------------------------------------ */
/* Gotaku sponsor banner (home page + chapter ending) */
.home-banner,
.rpage-chap-ending__banner,
a[href*="gotaku.to"],
a[href*="utm_source"][rel~="sponsored"],
img[src*="gotaku-banner"] {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
}

/* Cloudflare analytics beacon + its 1x1 hidden iframe */
iframe[src*="cloudflareinsights.com"],
script[src*="cloudflareinsights.com"],
iframe[width="1"][height="1"][src*="cloudflare"],
[data-cf-beacon] {
  display: none !important;
}

/* Generic ad containers (future-proofing; harmless if unmatched) */
.adsbygoogle, .ad-banner, .ad-container, .advert,
[id^="google_ads"], [id^="div-gpt-ad"],
[class*="ad-slot"], [id*="ad-banner"] {
  display: none !important;
}

/* ------------------------------------------------------------------ *
 *  9. Side column cleanup — drop Top 10 Uploaders / Latest Posts /
 *     Latest Reviews / Latest Comments; keep PWA/popular-manga panel.
 *     :has() suppresses whole asides before React mounts (no flash).
 *     PWA promo is intentionally visible; the fallback whitelist keeps
 *     it (and the popular list) exempt from the bare-ul.comments rule.
 * ------------------------------------------------------------------ */
.side-col aside:has(.top-uploaders),
.side-col aside:has(.latest-posts),
.side-col aside:has(.latest-reviews) {
  display: none !important;
}
/* Latest Comments panel (bare ul.comments): hide any side-col aside that
 * is neither the PWA promo group nor the popular list. The JS pass below
 * removes them outright; this rule is the no-flash fallback (browsers
 * without :has() simply keep panels until the JS pass — still removed). */
@supports selector(:has(*)) {
  .side-col aside:not(:has(ol.side-list, .pwa-banner-group)) {
    display: none !important;
  }
}
`;

  function injectCSS(css, id) {
    const el = document.createElement('style');
    el.id = id;
    el.textContent = css;
    document.documentElement.appendChild(el);
    return el;
  }

  /* ------------------------------------------------------------------ *
   *  2. History button (regular hyperlink, beside the user menu)
   * ------------------------------------------------------------------ */
  function addHistoryButton() {
    const right = document.querySelector('.topnav__right');
    if (!right || right.querySelector('.cxplus-history')) return;

    const userMenu = right.querySelector('.usermenu');
    const a = document.createElement('a');
    a.className = 'cxplus-history';
    a.href = CFG.historyHref;
    a.title = 'History';
    a.setAttribute('aria-label', 'History');
    a.textContent = CFG.historyIcon;
    if (userMenu && userMenu.parentElement === right) {
      right.insertBefore(a, userMenu);               // beside (before) the user menu
    } else {
      right.appendChild(a);
    }
  }

  /* ------------------------------------------------------------------ *
   *  4. Card layout: move .card__meta right after .card__title
   * ------------------------------------------------------------------ */
  function reorderCardMeta(root) {
    const cards = (root || document).querySelectorAll('.card__body');
    for (const body of cards) {
      const title = body.querySelector(':scope > .card__title');
      const meta  = body.querySelector(':scope > .card__meta');
      if (title && meta && meta.previousElementSibling !== title) {
        title.insertAdjacentElement('afterend', meta);
      }
    }
  }

  /* ------------------------------------------------------------------ *
   *  5. Chapter progress colors
   * ------------------------------------------------------------------ */
  function colorProgress(root) {
    const spans = (root || document).querySelectorAll('.card__ch');
    for (const span of spans) {
      if (span.dataset.cxplus) continue;
      const text = span.textContent || '';
      const m = text.match(/(\d+)\s*\/\s*(\d+)/);
      if (!m) {
        // "No chapters viewed (—)": dash marker or bare "Ch.x" without a ratio
        span.dataset.cxplus = 'none';
        continue;
      }
      const read = Number(m[1]), tot = Number(m[2]);
      if (read > tot)                 span.dataset.cxplus = 'over';    // gold
      else if (read === tot)          span.dataset.cxplus = 'full';    // green
      else                            span.dataset.cxplus = 'partial'; // red
    }
  }

  /* ------------------------------------------------------------------ *
   *  6. Chapter keyboard shortcuts
   * ------------------------------------------------------------------ */
  function isTyping(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
        || el.isContentEditable === true;
  }

  /* ------------------------------------------------------------------ *
   *  6. Chapter keyboard shortcuts — one document-level listener.
   *
   *  Ground truth from the site's read bundle (tpro2m-BcFFmonw2.js):
   *    nav:   button.rpage-floatctl__btn  aria-label/title "Next chapter"
   *                                    /  "Previous chapter" (capital P!)
   *    end:   button.rpage-chap-ending__nav-btn (Prev/Next, no aria-label)
   *    zoom:  button.rpage-zoom__btn     "Shrink image" / "Enlarge image"
   *                                 (+ a second widget: "Zoom out"/"Zoom in")
   *  Real chapter URLs: /title/<slug>/<id>-chapter-<n> (see isReader above).
   * ------------------------------------------------------------------ */
  function clickReaderBtn(sel) {
    const btn = document.querySelector(sel);
    if (btn && !btn.disabled) { btn.click(); return true; }
    return false;
  }

  function onKeydown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isTyping(e.target)) return;

    if (FEATURES.chapterKeys && isReader()) {
      switch (e.key) {
        case 'ArrowRight':
        case ' ':                       // Space
          e.preventDefault();
          clickReaderBtn('.rpage-floatctl__btn[aria-label="Next chapter"], .rpage-floatctl__btn[title="Next chapter"]')
            || clickReaderBtn('button[aria-label="Next chapter"], button[title="Next chapter"]');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          clickReaderBtn('.rpage-floatctl__btn[aria-label="Previous chapter"], .rpage-floatctl__btn[title="Previous chapter"]')
            || clickReaderBtn('.rpage-chap-ending__nav-btn[title="Previous chapter"]')
            || clickReaderBtn('button[aria-label="Previous chapter"], button[title="Previous chapter"]');
          break;
        case '-':
          e.preventDefault();
          clickReaderBtn('.rpage-zoom__btn[aria-label="Shrink image"]')
            || clickReaderBtn('.rpage-zoom__btn[aria-label="Zoom out"]');
          break;
        case '+':
        case '=':
          e.preventDefault();
          clickReaderBtn('.rpage-zoom__btn[aria-label="Enlarge image"]')
            || clickReaderBtn('.rpage-zoom__btn[aria-label="Zoom in"]');
          break;
      }
      return;
    }

    // user page, Titles tab: ←/→ (Space = next) change page.
    // The site's npager is an 8-number sliding window: Prev/First are not
    // rendered on the first pages of the window (user sees pages 1-5) and
    // Next/Last vanish on the last 4 (total shifts as bookmarks change), so
    // the arrow buttons alone miss those pages. Fallback chain — all through
    // the site's own SPA handlers (no reload, ?page= stays in sync):
    //   1. the rendered Prev/Next nav button, if this page has one;
    //   2. the site's number button for page±1 — the window math keeps it
    //      rendered whenever that page exists; its handler updates React
    //      state and rewrites ?page= (the "+1/-1 in the URL");
    //   3. nothing (boundary: page 0 or past the last) → no-op.
    if (FEATURES.bookmarkNav
        && location.pathname === '/user' && new URLSearchParams(location.search).get('tab') === 'titles') {
      const dir = (e.key === 'ArrowRight' || e.key === ' ') ? 1
                : (e.key === 'ArrowLeft' ? -1 : 0);
      if (dir) {
        const active = document.querySelector('.npager__num.is-active');
        const current = active ? Number(active.textContent)
                                : (Number(new URLSearchParams(location.search).get('page')) || 1);
        const target = current + dir;
        if (target >= 1) {
          const nav = document.querySelector(`.npager__nav[aria-label="${dir > 0 ? 'Next' : 'Previous'} page"]`);
          const num = [...document.querySelectorAll('.npager__num')]
            .find(b => Number(b.textContent) === target);
          const hit = (nav && !nav.disabled) ? nav : num;
          if (hit) { e.preventDefault(); hit.click(); }
        }
      }
    }
  }

  /* ------------------------------------------------------------------ *
   *  7. Content preferences (settings_v2)
   * ------------------------------------------------------------------ */
  function readSettings() {
    try {
      const raw = localStorage.getItem('settings_v2');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.state && typeof parsed.state === 'object') {
        return parsed;
      }
      return null;
    } catch { return null; }
  }

  function applyContentPrefs() {
    let changed = false;
    let settings = readSettings();

    if (!settings) {
      // bootstrap a minimal persisted shape; the site's migrate (v4) will accept it
      settings = { state: {}, version: 4 };
    }
    const s = settings.state;

    // Content Filter → Pornographic (all four ratings enabled)
    const want = [...CFG.contentRatings];
    const have = Array.isArray(s.contentRatings) ? s.contentRatings : null;
    if (!have || want.length !== have.length || want.some((r, i) => r !== have[i])) {
      s.contentRatings = want;
      changed = true;
    }

    // Block genres 8 (Boy Love) and 29 (Tragedy), preserving existing ones
    if (!Array.isArray(s.blockedGenres)) s.blockedGenres = [];
    for (const id of CFG.blockedGenres) {
      if (!s.blockedGenres.includes(id)) { s.blockedGenres.push(id); changed = true; }
    }

    if (changed) {
      settings.version = 4;
      try {
        localStorage.setItem('settings_v2', JSON.stringify(settings));
        sessionStorage.setItem(CFG.sessionKey, '1');
        return 'reload';                              // caller decides to reload once
      } catch { /* storage full / blocked: give up silently */ }
    }
    return 'noop';
  }

  /* ------------------------------------------------------------------ *
   *  8. Ad blocker — network, popup and redirect blocking
   *
   *  Findings from the site's own bundles: its ad surface is the Gotaku
   *  sponsor banner (home + chapter ending), PWA/Discord promo panels,
   *  and the Cloudflare Insights analytics beacon. Cloudflare Turnstile
   *  (challenges.cloudflare.com) is the CAPTCHA — never blocked. Same-origin
   *  window.open popups (image viewer, OAuth) are kept working.
   * ------------------------------------------------------------------ */
  const AD = {
    // hostnames whose requests are dropped outright
    blockHosts: [
      'gotaku.to',
      'cloudflareinsights.com',
      // common third-party ad/analytics networks (future-proofing)
      'doubleclick.net', 'googlesyndication.com', 'google-analytics.com',
      'googletagmanager.com', 'adservice.google.com', 'adnxs.com',
      'amazon-adsystem.com', 'taboola.com', 'outbrain.com', 'criteo.com',
      'scorecardresearch.com', 'quantserve.com', 'hotjar.com',
    ],
    // path fragments on SAME-origin URLs that mark ad assets
    blockPathFragments: ['gotaku-banner', 'utm_source='],
    allowHosts: ['challenges.cloudflare.com'],      // Turnstile captcha — required
  };

  const originHost = () => location.hostname;

  function hostBlocked(urlStr) {
    try {
      const u = new URL(urlStr, location.href);
      const host = u.hostname;
      if (AD.allowHosts.some(a => host === a || host.endsWith('.' + a))) return false;
      if (host === originHost()) {
        // same-origin: only drop known ad asset paths
        return AD.blockPathFragments.some(f => (u.pathname + u.search).includes(f));
      }
      return AD.blockHosts.some(b => host === b || host.endsWith('.' + b));
    } catch { return false; }
  }

  // 8a. Block <script src=...> to ad hosts before it ever executes
  function installScriptGuard() {
    const origSet = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, 'src');
    if (!origSet || origSet.set.__cxplus) return;
    const newSet = function (v) {
      if (typeof v === 'string' && hostBlocked(v)) {
        // neutralize: point at about:blank (request will be a no-op)
        return origSet.set.call(this, 'about:blank');
      }
      return origSet.set.call(this, v);
    };
    newSet.__cxplus = true;
    try { Object.defineProperty(HTMLScriptElement.prototype, 'src', { ...origSet, set: newSet }); }
    catch { /* prototype locked: CSS/DOM hiding still covers us */ }

    // Remove already-inserted ad scripts (runs before page scripts on document-start)
    const stripAdScripts = (root) => {
      for (const s of (root || document).querySelectorAll('script[src]')) {
        if (hostBlocked(s.src)) s.remove();
      }
    };
    stripAdScripts(document);
    return stripAdScripts;
  }

  // 8b. Block <iframe> creation/loading for ad hosts (keeps same-origin + Turnstile)
  function installIframeGuard() {
    const origSet = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
    if (!origSet || origSet.set.__cxplus) return;
    const newSet = function (v) {
      if (typeof v === 'string' && hostBlocked(v)) {
        return origSet.set.call(this, 'about:blank');
      }
      return origSet.set.call(this, v);
    };
    newSet.__cxplus = true;
    try { Object.defineProperty(HTMLIFrameElement.prototype, 'src', { ...origSet, set: newSet }); }
    catch { /* fall back to CSS hiding + mutation removal */ }
  }

  // 8c. Block cross-origin ad popups/popunders, keep same-origin ones
  function installPopupGuard() {
    const origOpen = window.open;
    if (origOpen.__cxplus) return;
    const wrapped = function (url, name, features) {
      if (url != null && String(url) !== '' && String(url) !== 'about:blank') {
        if (hostBlocked(String(url))) {
          // ad popup: swallow it
          return null;
        }
      }
      return origOpen.apply(this, arguments);
    };
    wrapped.__cxplus = true;
    window.open = wrapped;
  }

  // 8d. Neutralize ad-based top-level redirects (beforeunload/adjump style).
  //     The site itself never does this today; this is defense in depth. Only
  //     blocks programmatic navigation TO ad hosts — user clicks are untouched.
  function installRedirectGuard() {
    const guard = (fnName) => {
      const orig = window.location[fnName] && window.location[fnName].bind(window.location);
      // location.assign/cannot be reassigned on some browsers; try/catch everything
      try {
        Object.defineProperty(window.location, fnName, {
          value: function (url) {
            if (url != null && hostBlocked(String(url))) return;
            return orig(url);
          }, writable: true, configurable: true,
        });
      } catch { /* Location props are non-configurable in modern browsers: fine */ }
    };
    guard('assign');
    guard('replace');
  }

  // 8e. Remove ad nodes that slip past CSS (belt and suspenders with the MO)
  function sweepAdNodes(root) {
    const doc = root || document;
    if (!doc.querySelectorAll) return;
    doc.querySelectorAll(
      'a[href*="gotaku.to"], img[src*="gotaku-banner"], ' +
      'iframe[src*="cloudflareinsights.com"], script[src*="cloudflareinsights.com"]'
    ).forEach(el => el.remove());
  }

  /* ------------------------------------------------------------------ *
   *  9. Side column cleanup
   *
   *  Real markup (from the live site): the home .side-col has 5 panels —
   *  1. PWA promo + popular manga (ol.side-list)  → KEEP
   *  2. Top 10 Uploaders   (ol.top-uploaders)      → remove
   *  3. Latest Posts       (ul.latest-posts)       → remove
   *  4. Latest Reviews     (ul.comments.latest-reviews) → remove
   *  5. Latest Comments    (bare ul.comments)      → remove
   *  Scoped to .side-col so the /uploaders leaderboard (top-uploaders--full)
   *  and reader/title comment lists are never touched.
   * ------------------------------------------------------------------ */
  const SIDE_REMOVE_SELECTORS = [
    '.side-col aside:has(ol.top-uploaders)',         // Top 10 Uploaders
    '.side-col aside:has(ul.latest-posts)',          // Latest Posts
    '.side-col aside:has(ul.latest-reviews)',        // Latest Reviews
  ];

  function removeSidePanels(root) {
    const doc = root || document;
    if (!doc.querySelectorAll) return;
    for (const sel of SIDE_REMOVE_SELECTORS) {
      try { doc.querySelectorAll(sel).forEach(el => el.remove()); } catch { /* :has unsupported */ }
    }
    // Latest Comments: side-col asides that contain neither the popular list
    // nor the PWA group — i.e. the leftover bare-ul.comments panel. Verify by
    // list class so a future extra panel is only removed if it IS one of the
    // four widget types (bare ul.comments here).
    for (const aside of [...doc.querySelectorAll('.side-col > aside.panel')]) {
      if (aside.querySelector('ol.top-uploaders, ul.latest-posts, ul.latest-reviews')) { aside.remove(); continue; }
      // bare ul.comments and nothing else of value → Latest Comments panel
      const lists = [...aside.querySelectorAll(':scope ul, :scope ol')];
      if (lists.length && lists.every(l => l.classList.contains('comments'))) aside.remove();
    }
  }

  /* ------------------------------------------------------------------ *
   *  10. Title page side column order — Recommendations above
   *      "Featured in collections" inside .mpage__side.
   *
   *  Site order (from the live bundle): Verdict (Qu), Featured in
   *  collections (ut), Recommendations (xt). Each renders as
   *  section.mpage__sec (expanded) or section.section--minimized with a
   *  span.rail-minimized__title (minimized) — handle both. Identify the
   *  two sections by their heading text; move Recommendations directly
   *  before Featured. Idempotent: no-op when already in order, and safe
   *  if either section is absent (e.g. no collections yet).
   * ------------------------------------------------------------------ */
  const RECS_TEXT = 'Recommendations';
  const FEATURED_TEXT = 'Featured in collections';

  function sectionTitle(sec) {
    if (!sec) return '';
    const h = sec.querySelector('.mpage__sec-title, .rail-minimized__title');
    return (h && h.textContent || '').trim();
  }

  function reorderTitleSide(root) {
    const doc = root || document;
    if (!doc.querySelectorAll) return;
    const side = doc.querySelector('.mpage__side');
    if (!side) return;                                // not a title page / no side col
    const secs = [...side.children].filter(el => el.tagName === 'SECTION');
    const recs = secs.find(s => sectionTitle(s) === RECS_TEXT);
    const feat = secs.find(s => sectionTitle(s) === FEATURED_TEXT);
    if (!recs || !feat) return;                       // nothing to reorder
    if (recs.nextElementSibling === feat) return;     // already in the desired order
    side.insertBefore(recs, feat);                    // moves the whole section
  }

  /* ------------------------------------------------------------------ *
   *  Boot + observers
   * ------------------------------------------------------------------ */
  function init() {
    // --- ad-blocker network guards FIRST: before any page script sets a src ---
    let stripAdScripts = null;
    try { stripAdScripts = installScriptGuard(); } catch { /* CSS hiding still applies */ }
    try { installIframeGuard(); } catch {}
    try { installPopupGuard(); } catch {}
    try { installRedirectGuard(); } catch {}

    // --- CSS first, before first paint of styles that depend on it ---
    injectCSS(AMOLED_CSS, 'cxplus-css');

    // --- content prefs: run early, reload at most once per session ---
    try {
      const result = applyContentPrefs();
      if (result === 'reload' && !sessionStorage.getItem(CFG.sessionKey + '.done')) {
        sessionStorage.setItem(CFG.sessionKey + '.done', '1');
        location.reload();
        return;                                       // page reloads; observers re-init
      }
    } catch { /* never block the page on prefs */ }

    // --- keyboard shortcuts ---
    window.addEventListener('keydown', onKeydown, true);

    // --- dynamic DOM features ---
    const runAll = () => {
      addHistoryButton();
      reorderCardMeta(document);
      colorProgress(document);
      if (stripAdScripts) stripAdScripts(document);
      sweepAdNodes(document);
      removeSidePanels(document);
      reorderTitleSide(document);                      // title page: recs above featured
    };
    runAll();

    // Throttle MutationObserver work: coalesce bursts into one pass per frame.
    let scheduled = false;
    const mo = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        addHistoryButton();
        reorderCardMeta(document);
        colorProgress(document);
        if (stripAdScripts) stripAdScripts(document);
        sweepAdNodes(document);
        removeSidePanels(document);                    // side col panels (React re-mounts)
        reorderTitleSide(document);                    // title side re-order (React re-mounts)
      });
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
