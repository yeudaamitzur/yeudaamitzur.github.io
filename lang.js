/* ---- Site language: English by default, Hebrew on request ----
   Loaded in the <head> of every page. The English text in the HTML stays the source; Hebrew lives in
   he.js as a dictionary keyed by the English text of each block (a paragraph, a heading, a link...).
   In Hebrew mode the page is held invisible, he.js is loaded, and siteLang.apply() (called once,
   just before the page's own scripts at the end of <body>) swaps every block it has a translation
   for, so the page's scripts measure and animate the Hebrew, never the English.
   The layout stays as designed; only the translated text runs right to left.
   ?lang=he or ?lang=en in a link sets the choice; it is then remembered on this browser. */
(function () {
  var KEY = 'site-lang';
  var m = /[?&]lang=(he|en)(?:&|$)/.exec(location.search);
  var lang = null;
  try { if (m) localStorage.setItem(KEY, m[1]); lang = localStorage.getItem(KEY); } catch (e) { lang = m && m[1]; }
  if (lang !== 'he') lang = 'en';
  var root = document.documentElement;
  var held = false;

  function release() {
    if (!held) return; held = false;
    var s = document.getElementById('he-hold'); if (s) s.remove();
  }

  {
    // Hebrew letters inside the site's own font families come from one sans and one serif (Dec 19,
    // Yehuda's pick): Google Sans for the sans families, Libertinus Serif (and its true italic, for
    // accents like "יחד") for the serifs. Latin letters keep Hanken Grotesk, Inter and the serifs.
    // The files only download once Hebrew is on the page (the עב on the switch, or the Hebrew site).
    // he-sans.woff2 has its weight axis renumbered 600-900 for the design's 400-700, so Hebrew
    // reads 200 lighter than the Latin weight it is asked for (Hanken 700 -> 500, 600 -> 400),
    // never below 400: the delicate weights he chose, with no per-heading CSS.
    // Chrome only reaches for a face whose weight and style descriptors are IDENTICAL to the face it
    // picked for the Latin letters of that family: it groups a family's faces by those descriptors
    // before it ever looks at unicode-range. A Hebrew face declared 100-900 beside Google's 200-800
    // (or beside its single 300, 400... faces) was therefore never used at all, and every Hebrew
    // letter fell back to the system font. So each family's Hebrew faces copy the descriptors of
    // that page's own Google Fonts request, one for one.
    var HE = 'U+0590-05FF, U+FB1D-FB4F, U+20AA, U+25CC';
    // size-adjust: Hebrew letters stand at ~85% of Hanken's capitals, and "יחד" as tall as the
    // body of Instrument Serif's italic (measured on the proposal board he picked from)
    var SANS_SIZE = '94%', SERIF_SIZE = '105%';
    var SERIFS = { 'Instrument Serif': 1, 'Playfair Display': 1, 'Metal': 1 }, SANS = { 'Hanken Grotesk': 1, 'Inter': 1 };
    var face = function (fam, w, st) {
      var serif = !!SERIFS[fam];
      var file = serif ? (st === 'italic' ? 'he-serif-italic.woff2' : 'he-serif.woff2') : 'he-sans.woff2';
      return "@font-face{font-family:'" + fam + "';src:url(fonts/" + file + "?v=2) format('woff2');font-weight:" + w + ';' +
        'font-style:' + st + ';font-display:swap;size-adjust:' + (serif ? SERIF_SIZE : SANS_SIZE) + ';unicode-range:' + HE + '}';
    };
    var css = '', seen = {};
    var link = document.querySelector('link[href*="fonts.googleapis.com/css2"]');
    var q = link ? (link.getAttribute('href').split('?')[1] || '') : '';
    q.split('&').forEach(function (kv) {
      if (kv.indexOf('family=') !== 0) return;
      var v = decodeURIComponent(kv.slice(7)).replace(/\+/g, ' '), at = v.indexOf(':');
      var fam = at < 0 ? v : v.slice(0, at), spec = at < 0 ? '' : v.slice(at + 1);
      if (!SERIFS[fam] && !SANS[fam]) return;
      seen[fam] = 1;
      if (!spec) { css += face(fam, '400', 'normal'); return; }
      var axes = spec.split('@')[0].split(','), tuples = (spec.split('@')[1] || '').split(';');
      tuples.forEach(function (t) {
        var vals = t.split(','), w = '400', st = 'normal';
        axes.forEach(function (a, k) {
          if (a === 'wght') w = vals[k].replace('..', ' ');
          if (a === 'ital') st = vals[k] === '1' ? 'italic' : 'normal';
        });
        css += face(fam, w, st);
      });
    });
    // a family this page does not request from Google gets the full range
    Object.keys(SERIFS).concat(Object.keys(SANS)).forEach(function (fam) {
      if (!seen[fam]) css += face(fam, '100 900', 'normal') + face(fam, '100 900', 'italic');
    });
    var fs = document.createElement('style'); fs.textContent = css; document.head.appendChild(fs);
  }

  if (lang === 'he') {
    root.lang = 'he';
    root.classList.add('is-he');
    var hold = document.createElement('style'); hold.id = 'he-hold'; hold.textContent = 'html.is-he body{opacity:0!important}';
    document.head.appendChild(hold); held = true;
    setTimeout(release, 3000);   // never leave the page blank, whatever happens
    document.write('<script src="he.js?v=2"><\/script>');
  }

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function tr(s) { return (lang === 'he' && window.HE_DICT && window.HE_DICT[norm(s)]) || s; }

  // The same blocks the dictionary was built from: every run of text is lifted to the nearest
  // element that is not just an inline piece of a larger sentence.
  var TEXTY = /^(P|H[1-6]|LI|FIGCAPTION|BLOCKQUOTE|DT|DD|TD|TH|BUTTON|LABEL|SPAN|A|STRONG|B|EM|I|SMALL|Q|CITE|SUP|SUB|MARK|TIME|CODE|LEGEND|CAPTION|SUMMARY|U|S|DEL|INS|ABBR)$/;
  function units() {
    var set = [], seen = new Set();
    var tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = tw.nextNode())) {
      if (!/[A-Za-z]/.test(n.nodeValue)) continue;
      var el = n.parentElement;
      if (!el || el.closest('script,style,noscript,svg,canvas,template,.lang-switch')) continue;
      while (el.parentElement && el.parentElement !== document.body) {
        var par = el.parentElement, own = false;
        for (var c = par.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && c.nodeValue.trim()) { own = true; break; }
        if (own || (getComputedStyle(el).display === 'inline' && TEXTY.test(par.tagName))) el = par; else break;
      }
      if (!seen.has(el)) { seen.add(el); set.push(el); }
    }
    return set.filter(function (u) { return !set.some(function (o) { return o !== u && o.contains(u); }); });
  }

  // A translation is HTML. <k0></k0> puts back the block's first child element untouched (an icon,
  // a link...), <k1>text</k1> puts back its second child with its text replaced.
  function render(unit, html) {
    var t = document.createElement('template'); t.innerHTML = html;
    var kids = unit.children;
    Array.prototype.slice.call(t.content.querySelectorAll('*')).forEach(function (k) {
      var mm = /^K(\d+)$/.exec(k.tagName); if (!mm) return;
      var src = kids[+mm[1]];
      if (!src) { k.replaceWith(document.createTextNode(k.textContent)); return; }
      var c = src.cloneNode(true), txt = k.textContent;
      if (txt.trim()) {
        var w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT), tn;
        while ((tn = w.nextNode())) if (tn.nodeValue.trim()) { tn.nodeValue = txt; break; }
      }
      k.replaceWith(c);
    });
    var align = getComputedStyle(unit).textAlign;
    unit.replaceChildren(t.content);
    unit.setAttribute('dir', 'rtl');
    if (align === 'left' || align === 'start') { unit.style.textAlign = 'right'; return unit; }
  }

  // A heading held to a narrow measure sits at the LEFT of its column in English. Read right to left
  // it has to hug the column's right edge instead, or its lines end short of the paragraph under it.
  function hugRight(u) {
    var p = u.parentElement; if (!p) return;
    var cs = getComputedStyle(u), ps = getComputedStyle(p);
    if (!/^(block|flow-root|list-item)$/.test(cs.display) || cs.float !== 'none' || /absolute|fixed/.test(cs.position)) return;
    if (parseFloat(cs.marginLeft) !== 0) return;
    var flowOk = ps.display === 'block' || ps.display === 'flow-root' ||
      (/flex/.test(ps.display) && /column/.test(ps.flexDirection) && /^(normal|stretch|flex-start|start)$/.test(ps.alignItems)) ||
      (/grid/.test(ps.display) && /^(normal|stretch|start|legacy)$/.test(ps.justifyItems));
    if (!flowOk) return;
    var room = p.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
    if (u.offsetWidth < room - 2) u.style.marginLeft = 'auto';
  }

  function translate() {
    var D = window.HE_DICT; if (!D) return;
    var lefts = [];
    units().forEach(function (u) { var v = D[norm(u.textContent)]; if (v && render(u, v)) lefts.push(u); });
    lefts.forEach(hugRight);
    ['alt', 'aria-label', 'title', 'placeholder', 'data-type', 'data-dots'].forEach(function (a) {
      document.querySelectorAll('[' + a + ']').forEach(function (el) {
        var v = D[norm(el.getAttribute(a))]; if (!v) return;
        // the hero's dotted line keeps its English text too: hero-dots sizes its dot grid from it
        if (a === 'data-dots') el.setAttribute('data-dots-en', el.getAttribute(a));
        el.setAttribute(a, v);
      });
    });
    document.querySelectorAll('[data-type]').forEach(function (el) { el.setAttribute('dir', 'rtl'); });
    // pictures redrawn in Hebrew (Talmind's colour and type sheets): same size and layout, mirrored
    document.querySelectorAll('img[data-src-he]').forEach(function (im) { im.src = im.getAttribute('data-src-he'); });
    document.querySelectorAll('canvas[data-dots]').forEach(function (el) { el.setAttribute('dir', 'rtl'); });
    var t = D[norm(document.title)]; if (t) document.title = t;
    document.querySelectorAll('meta[name=description],meta[property^="og:"],meta[name^="twitter:"]').forEach(function (m) {
      var v = m.content && D[norm(m.content)]; if (v) m.content = v;
    });
  }

  function choose(next) {
    if (next === lang) return;
    try { localStorage.setItem(KEY, next); } catch (e) {}
    var u = new URL(location.href);
    u.searchParams.delete('lang');
    if (next === 'he') { try { if (localStorage.getItem(KEY) !== 'he') u.searchParams.set('lang', 'he'); } catch (e) { u.searchParams.set('lang', 'he'); } }
    if (u.href === location.href) location.reload(); else location.replace(u.href);
  }

  // One quiet button with a small globe that names only the language you can switch TO: "עב" on the
  // English site, "EN" on the Hebrew one. It sits in the header pill just before Contact, beside the
  // phone menu button, and at the foot of the phone drawer.
  var GLOBE = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/>' +
    '<path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>';
  function switchEl(cls) {
    var to = lang === 'he' ? 'en' : 'he';
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'lang-switch ' + cls;
    b.innerHTML = GLOBE + '<span class="lang-switch__to" lang="' + to + '">' + (to === 'he' ? 'עב' : 'EN') + '</span>';
    b.setAttribute('aria-label', to === 'he' ? 'עברית - Switch to Hebrew' : 'English - עבור לאנגלית');
    b.title = to === 'he' ? 'עברית' : 'English';
    b.addEventListener('click', function () { choose(to); });
    return b;
  }
  function addSwitch() {
    var exp = document.querySelector('.hdr__expand');
    if (exp && !exp.querySelector('.lang-switch')) {
      var before = exp.querySelector('.hdr__cta') || exp.querySelector('.hdr__menu');   // Contact stays the rightmost
      exp.insertBefore(switchEl('lang-switch--pill'), before || null);
    }
    // in the open phone menu it stays right beside the avatar, where it sat in the closed bar
    var dr = document.querySelector('.hdr__drawer');
    if (dr && !dr.querySelector('.lang-switch')) {
      var ava = dr.querySelector('.hdr__drawer-top .hdr__drawer-ava'), sw = switchEl('lang-switch--drawer');
      if (ava) ava.parentNode.insertBefore(sw, ava.nextSibling); else dr.appendChild(sw);
    }
  }

  // The header bar's open width, for its open/close animation (--exp-w in styles.css): the sum of
  // what is inside it, read in px whatever state it is in, so it is right even mid-animation or
  // while the bar is folded. Re-read once the fonts land and when the window changes size.
  function measureBar() {
    var e = document.querySelector('.hdr--float .hdr__expand'); if (!e) return;
    var cs = getComputedStyle(e), rem = parseFloat(getComputedStyle(root).fontSize) || 16;
    var px = function (v) { v = String(v).trim(); return /rem$/.test(v) ? parseFloat(v) * rem : parseFloat(v) || 0; };
    var w = px(cs.getPropertyValue('--exp-pl')) + px(cs.getPropertyValue('--exp-pr')), n = 0;
    Array.prototype.forEach.call(e.children, function (c) {
      var k = getComputedStyle(c); if (k.display === 'none' || k.position === 'absolute') return;
      w += c.getBoundingClientRect().width + (parseFloat(k.marginLeft) || 0) + (parseFloat(k.marginRight) || 0); n++;
    });
    if (n > 1) w += (parseFloat(cs.columnGap) || 0) * (n - 1);
    e.style.setProperty('--exp-w', Math.ceil(w + 1) + 'px');
  }

  function apply() {
    try { addSwitch(); if (lang === 'he') translate(); } finally { release(); }
    measureBar();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureBar);
    var t; addEventListener('resize', function () { clearTimeout(t); t = setTimeout(measureBar, 120); });
  }

  window.siteLang = { lang: lang, apply: apply, t: tr, choose: choose };
})();
