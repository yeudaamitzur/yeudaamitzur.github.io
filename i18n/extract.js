// Run from the repo root with the site served on :8765:  node i18n/extract.js
const { chromium } = require("playwright");
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
  const out = {};
  for (const page of ['index', 'moredri', 'talmind', 'traildesk', 'bianca']) {
    const p = await ctx.newPage();
    await p.route(/moredri\.com|fonts\.g/, r => r.abort());
    await p.goto(`http://localhost:8765/${page}.html`, { waitUntil: 'load' });
    out[page] = await p.evaluate(() => {
      const norm = (s) => s.replace(/\s+/g, ' ').trim();
      const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'CANVAS', 'TEMPLATE', 'svg']);
      const units = new Set();
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = tw.nextNode())) {
        if (!/[A-Za-z]/.test(n.nodeValue)) continue;
        let el = n.parentElement, bad = false;
        for (let a = el; a; a = a.parentElement) if (SKIP.has(a.tagName) || a.closest('svg')) { bad = true; break; }
        if (bad) continue;
        while (el.parentElement && el.parentElement !== document.body) {
          const par = el.parentElement;
          const disp = getComputedStyle(el).display;
          const parOwn = [...par.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim());
          const TB = /^(P|H[1-6]|LI|FIGCAPTION|BLOCKQUOTE|DT|DD|TD|TH|BUTTON|LABEL|SPAN|A|STRONG|B|EM|I|SMALL|Q|CITE|SUP|SUB|MARK|TIME|CODE|LEGEND|CAPTION|SUMMARY|U|S|DEL|INS|ABBR)$/;
          if (parOwn || (disp === 'inline' && TB.test(par.tagName))) el = par; else break;
        }
        units.add(el);
      }
      const arr = [...units].filter(u => ![...units].some(o => o !== u && o.contains(u)));
      const res = arr.map(u => ({ tag: u.tagName.toLowerCase(), cls: u.className && typeof u.className === 'string' ? u.className.split(' ')[0] : '', key: norm(u.textContent), html: norm(u.innerHTML) }));
      const attrs = [];
      document.querySelectorAll('[alt],[aria-label],[title],[placeholder],[data-type],[data-dots]').forEach(el => {
        for (const a of ['alt', 'aria-label', 'title', 'placeholder', 'data-type', 'data-dots']) {
          const v = el.getAttribute(a); if (v && /[A-Za-z]{2}/.test(v)) attrs.push({ a, v: norm(v) });
        }
      });
      const meta = [...document.querySelectorAll('meta[name=description],meta[property="og:title"],meta[property="og:description"],meta[name="twitter:title"],meta[name="twitter:description"]')].map(m => ({ a: 'meta', v: norm(m.content) }));
      return { title: document.title, units: res, attrs, meta };
    });
    await p.close();
  }
  fs.writeFileSync(require('path').join(__dirname, 'units.json'), JSON.stringify(out, null, 1));
  for (const [k, v] of Object.entries(out)) {
    const keys = new Set(v.units.map(u => u.key));
    console.log(k, 'units', v.units.length, 'unique', keys.size, 'words', [...keys].join(' ').split(/\s+/).length, 'attrs', new Set(v.attrs.map(a => a.v)).size, 'meta', v.meta.length);
  }
  await b.close();
})();
