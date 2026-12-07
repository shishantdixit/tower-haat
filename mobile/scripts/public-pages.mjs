// Renders the KBK home page, privacy notice and terms into the API's wwwroot, from the same text
// the app shows (src/lib/legal.ts). The stores need these at public links.
//   node scripts/public-pages.mjs          write the pages
//   node scripts/public-pages.mjs --check  fail if the committed pages are out of date (CI)
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGAL, PRIVACY, TERMS } from '../src/lib/legal.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../src/TowerHaat.Api/wwwroot');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const css = `
:root{--primary:#e4572e;--text:#1c1b1f;--muted:#6b6a70;--bg:#f6f5f3;--border:#ebe9e5}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.6 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
main{max-width:720px;margin:0 auto;padding:24px 16px 64px}a{color:var(--primary)}
header{display:flex;align-items:center;gap:12px;margin-bottom:24px;text-decoration:none;color:inherit}
header img{width:44px;height:44px;border-radius:12px}header b{font-size:22px;letter-spacing:-.02em}header small{display:block;color:var(--primary);font-weight:600}
h1{font-size:28px;line-height:1.2;margin:0 0 6px}h2{font-size:19px;margin:28px 0 8px}.muted{color:var(--muted)}
.card{background:#fff;border:1px solid var(--border);border-radius:18px;padding:20px;margin:16px 0}
.hero{background:linear-gradient(160deg,#f0703f,#e4572e 45%,#b8361a);color:#fff;border-radius:24px;padding:32px 24px}
.hero h1{font-size:34px}.hero p{opacity:.92}footer{margin-top:40px;color:var(--muted);font-size:14px}`;

function shell(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="icon" href="/kbk-icon.png">
<style>${css}</style>
</head>
<body>
<main>
<a href="/"><header><img src="/kbk-icon.png" alt=""><span><b>KBK</b><small>Khana Banao Kamao</small></span></header></a>
${body}
<footer>${esc(LEGAL.operator)} · <a href="mailto:${LEGAL.contactEmail}">${LEGAL.contactEmail}</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></footer>
</main>
</body>
</html>
`;
}

function legalPage(page) {
  const sections = page.sections
    .map((s) => {
      const blocks = s.blocks
        .map((b) =>
          'p' in b
            ? `<p>${esc(b.p)}</p>`
            : `<ul>${b.list.map((i) => `<li>${i.lead ? `<strong>${esc(i.lead)}</strong> ` : ''}${esc(i.text)}</li>`).join('')}</ul>`,
        )
        .join('\n');
      return `${s.heading ? `<h2>${esc(s.heading)}</h2>\n` : ''}${blocks}`;
    })
    .join('\n');
  return shell(`${page.title} · KBK`, `<h1>${esc(page.title)}</h1>\n<p class="muted">Last updated ${esc(LEGAL.lastUpdated)}</p>\n${sections}`);
}

const home = shell(
  'KBK · Khana Banao Kamao',
  `<section class="hero">
<h1>Ghar ka khana,<br>aapki society mein</h1>
<p>Order home-cooked meals, snacks and cakes from home chefs who deliver to your society. Or cook at home and earn.</p>
</section>
<div class="card"><h2>For residents</h2><p>See the kitchens that deliver to your society, order in a few taps, pay the kitchen directly by UPI or cash, and follow your order live.</p></div>
<div class="card"><h2>For home chefs</h2><p>List your kitchen for free, choose the societies you deliver to, get order alerts on your phone and payments straight to your UPI ID.</p></div>
<p class="muted">The KBK app is coming to Google Play and the App Store.</p>`,
);

const pages = { 'index.html': home, 'privacy.html': legalPage(PRIVACY), 'terms.html': legalPage(TERMS) };

if (process.argv.includes('--check')) {
  const stale = Object.entries(pages).filter(([name, html]) => {
    try {
      return readFileSync(join(out, name), 'utf8') !== html;
    } catch {
      return true;
    }
  });
  if (stale.length) {
    console.error(`Out of date: ${stale.map(([n]) => n).join(', ')}. Run: node scripts/public-pages.mjs`);
    process.exit(1);
  }
} else {
  for (const [name, html] of Object.entries(pages)) {
    writeFileSync(join(out, name), html);
  }
  copyFileSync(join(here, '../assets/images/favicon.png'), join(out, 'kbk-icon.png'));
  console.log(`Wrote ${Object.keys(pages).join(', ')} to ${out}`);
}
