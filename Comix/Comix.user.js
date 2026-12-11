// ==UserScript==
// @name         Comix+
// @namespace    https://github.com/BlackSkuII
// @version      7.0
// @description  AMOLED purple theme, rounded zoom controls, History button, top pagination with first/last/ellipses, card meta reorder, chapter progress colors, reader keyboard shortcuts, content preferences, and an ad/popup/redirect blocker — for comix.li / comix.st / comix.ws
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
    pagerSpread: 4,                        // pages shown before/after current
    historyIcon: '𖤘',                      // U+16918 BAMUM LETTER PHASE-D NDON
    historyHref: '/user?tab=titles&page=1',
    sessionKey: 'cxplus.prefsApplied',
  };

  const isReader = () => /^\/title\/[^/]+\/chapter\//.test(location.pathname);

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

/* --- Top pagination (mirrors npager look, adds ellipses) --- */
.cxplus-pager {
  display: flex; justify-content: center; align-items: center;
  gap: 6px; margin: 4px 0 20px; flex-wrap: wrap;
}
.cxplus-pager__btn {
  min-width: 32px; height: 32px; padding: 0 10px;
  border-radius: var(--radius); border: 0; cursor: pointer;
  background: var(--surface); color: var(--text);
  font-size: var(--text-sm); font-weight: 500;
  display: inline-flex; align-items: center; justify-content: center;
  transition: background .15s, color .15s;
}
.cxplus-pager__btn:hover:not(:disabled):not(.is-active) { background: var(--surface-2); color: var(--text-emphasis); }
.cxplus-pager__btn:disabled { opacity: .35; cursor: default; color: var(--text-3); }
.cxplus-pager__btn.is-active { background: var(--accent); color: var(--accent-ink); font-weight: 700; }
.cxplus-pager__gap { color: var(--text-3); min-width: 14px; text-align: center; user-select: none; }
.cxplus-pager__nav svg { display: block; }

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

/* PWA / Discord promo panels */
.pwa-banner,
.pwa-banner-group,
aside.panel .pwa-banner-group {
  display: none !important;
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
   *  3. Top pagination for the Titles/Bookmarks page
   * ------------------------------------------------------------------ */

  // Build page-number list: first, last, ±spread around current, with gaps.
  function pageList(current, total, spread) {
    const pages = new Set([1, total, current]);
    for (let p = current - spread; p <= current + spread; p++) {
      if (p >= 1 && p <= total) pages.add(p);
    }
    const sorted = [...pages].sort((a, b) => a - b);
    const out = [];                                   // number | 'gap'
    let prev = 0;
    for (const p of sorted) {
      if (p - prev > 1) out.push('gap');
      out.push(p);
      prev = p;
    }
    return out;
  }

  /* Real page counts are recovered by sniffing the site's own API responses
   * (fetch wrapper below): {items: [...], meta: {page, lastPage, ...}}. */
  const pagerState = { total: 0 };

  function installFetchSniffer() {
    const origFetch = window.fetch;
    if (typeof origFetch !== 'function' || origFetch.__cxplus) return;
    const wrapped = function (input, init) {
      const p = origFetch.apply(this, arguments);
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if (/following-feed|\/me\/following/.test(url)) {
          p.then(res => {
            if (!res.ok) return;
            const clone = res.clone();
            clone.json().then(body => {
              const meta = body && body.meta;
              if (meta && Number.isFinite(Number(meta.lastPage))) {
                const t = Number(meta.lastPage);
                if (t > 0 && t !== pagerState.total) {
                  pagerState.total = t;
                  buildTopPager();                     // re-render with the true total
                }
              }
            }).catch(() => {});
          }).catch(() => {});
        }
      } catch { /* never break the site's requests */ }
      return p;
    };
    wrapped.__cxplus = true;
    window.fetch = wrapped;
  }

  function buildTopPager() {
    // only on the Titles tab of the user page
    const params = new URLSearchParams(location.search);
    const tab = params.get('tab');
    if (tab !== 'titles') return;

    const container = document.querySelector('.gpage__pager');
    if (!container) return;                           // single page (no pager at all)

    const bottom = container.querySelector('.npager');
    let current = Number(params.get('page')) || 1;
    let total = pagerState.total;

    if (bottom) {
      const active = bottom.querySelector('.npager__num.is-active');
      if (active) current = Number(active.textContent) || current;
      if (!total) {
        // npager shows a sliding 9-slot window; best DOM-only estimate is the
        // largest visible number. The sniffer replaces it with the true count
        // as soon as the API response for this page arrives.
        const nums = [...bottom.querySelectorAll('.npager__num')].map(n => Number(n.textContent));
        const navBtns = [...bottom.querySelectorAll('.npager__nav')];
        const nextBtn = navBtns.find(b => (b.getAttribute('aria-label') || '').includes('Next'));
        const lastBtn = navBtns[navBtns.length - 1];
        total = nums.length ? Math.max(...nums) : current;
        if (nextBtn && nextBtn.disabled && lastBtn && lastBtn.disabled) {
          total = Math.max(total, current);            // final window: max visible IS the total
        }
      }
    }
    if (!total || total < current) total = current;
    if (total <= 1) return;
    let host = document.querySelector('.cxplus-pager');
    if (host) host.remove();
    host = document.createElement('nav');
    host.className = 'cxplus-pager';
    host.setAttribute('aria-label', 'Pagination (top)');

    const mkBtn = (html, page, label, extra) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cxplus-pager__btn' + (extra || '');
      b.innerHTML = html;
      if (label) b.setAttribute('aria-label', label);
      if (page == null) { b.disabled = true; return b; }
      b.addEventListener('click', () => {
        const u = new URL(location.href);
        u.searchParams.set('tab', 'titles');
        u.searchParams.set('page', String(page));
        location.href = u.pathname + u.search;        // real navigation, like a hyperlink
      });
      return b;
    };

    const chevL  = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>';
    const chevR  = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';
    const chevLL = chevL + chevL, chevRR = chevR + chevR;

    host.appendChild(mkBtn(chevL, current > 1 ? current - 1 : null, 'Previous page'));
    host.appendChild(mkBtn(chevLL, current > 1 ? 1 : null, 'First page'));

    for (const item of pageList(current, total, CFG.pagerSpread)) {
      if (item === 'gap') {
        const g = document.createElement('span');
        g.className = 'cxplus-pager__gap';
        g.textContent = '…';
        host.appendChild(g);
      } else {
        host.appendChild(mkBtn(String(item), item, 'Page ' + item,
                               item === current ? ' is-active' : ''));
      }
    }

    host.appendChild(mkBtn(chevRR, current < total ? total : null, 'Last page'));
    host.appendChild(mkBtn(chevR, current < total ? current + 1 : null, 'Next page'));

    const anchor = container.closest('.user-content') || container.parentElement;
    const grid = anchor && (anchor.querySelector('.list-grid--cards') || anchor.querySelector('.list-grid'));
    (grid || container).parentElement.insertBefore(host, (grid || container));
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

  function clickReaderBtn(aria) {
    const btn = document.querySelector(`.rpage-floatctl__btn[aria-label="${aria}"], .rpage-chap-ending__nav-btn[title="${aria}"]`)
      || document.querySelector(`button[aria-label="${aria}"]`);
    if (btn && !btn.disabled) { btn.click(); return true; }
    return false;
  }

  function clickZoomBtn(aria) {
    const btn = document.querySelector(`.rpage-zoom__btn[aria-label="${aria}"]`);
    if (btn && !btn.disabled) { btn.click(); return true; }
    return false;
  }

  function onKeydown(e) {
    if (!isReader()) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isTyping(e.target)) return;

    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault();
        clickReaderBtn('Next chapter');
        break;
      case ' ':                       // Space
        e.preventDefault();
        clickReaderBtn('Next chapter');
        break;
      case 'ArrowLeft':
        e.preventDefault();
        clickReaderBtn('Previous chapter');
        break;
      case '-':
        e.preventDefault();
        clickZoomBtn('Shrink image') || clickZoomBtn('Zoom out');
        break;
      case '+':
      case '=':
        e.preventDefault();
        clickZoomBtn('Enlarge image') || clickZoomBtn('Zoom in');
        break;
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

    // --- fetch sniffer (feeds the top pager the true page count) ---
    installFetchSniffer();

    // --- keyboard shortcuts ---
    window.addEventListener('keydown', onKeydown, true);

    // --- dynamic DOM features ---
    const runAll = () => {
      addHistoryButton();
      buildTopPager();
      reorderCardMeta(document);
      colorProgress(document);
      if (stripAdScripts) stripAdScripts(document);
      sweepAdNodes(document);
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
        buildTopPager();                              // re-syncs when current page changes
        reorderCardMeta(document);
        colorProgress(document);
        if (stripAdScripts) stripAdScripts(document);
        sweepAdNodes(document);
      });
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });

    // Re-build pager on SPA URL changes (tab/page navigation without reload)
    let lastUrl = location.href;
    setInterval(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        buildTopPager();
      }
    }, 300);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
