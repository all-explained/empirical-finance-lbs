/**
 * Visual check of every page: builds must exist (npm run build). Serves dist/
 * with `astro preview`, then for each page × theme × viewport takes a
 * screenshot into screenshots/ and reports console errors, KaTeX errors and
 * horizontal overflow. A page with derivation toggles gets a second shot with
 * every toggle open (…-open.png); at desktop width, a step whose line of
 * algebra still scrolls is a problem. In both states, an equation number drawn
 * over its formula is a problem. Exits non-zero if any problem is found.
 *
 *   npm run screenshots              # all pages
 *   npm run screenshots -- 02        # only pages whose path contains "02"
 */
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { withPreview } from './lib/preview.mjs';

const OUT = 'screenshots';
const filter = process.argv[2];

function pages() {
  const found = [''];
  const dir = 'dist/chapters';
  if (existsSync(dir)) for (const d of readdirSync(dir)) if (statSync(join(dir, d)).isDirectory()) found.push(`chapters/${d}/`);
  return filter ? found.filter((p) => p.includes(filter)) : found;
}

/** Numbers, such as "(10.6)", of shown display equations whose number box intersects a box of the formula. */
const overlappingTags = (page) => page.evaluate(() => [...document.querySelectorAll('.katex-display .katex-html > .tag')].flatMap((tag) => {
  const t = tag.getBoundingClientRect();
  if (!t.width) return [];
  const hits = [...tag.parentElement.querySelectorAll('.base')].filter((b) => !tag.contains(b)).some((b) => {
    const r = b.getBoundingClientRect();
    return Math.min(r.right, t.right) - Math.max(r.left, t.left) > 0.5 && Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top) > 0.5;
  });
  return hits ? [tag.textContent] : [];
}));

let problems = 0;
await withPreview(async (browser, BASE) => {
  mkdirSync(OUT, { recursive: true });
  const viewports = { desktop: { width: 1280, height: 900 }, phone: { width: 375, height: 800 } };
  for (const path of pages()) {
    for (const theme of ['dark', 'light']) {
      for (const [vpName, viewport] of Object.entries(viewports)) {
        const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
        await context.addInitScript((t) => localStorage.setItem('theme', t), theme);
        const page = await context.newPage();
        const errors = [];
        page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(BASE + path, { waitUntil: 'networkidle' });
        // Scroll through so client:visible islands hydrate.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 500) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 60));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(600);
        const katexErrors = await page.locator('.katex-error').count();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        const name = `${(path || 'home').replace(/\/$/, '').replace(/\//g, '_')}-${theme}-${vpName}.png`;
        await page.screenshot({ path: join(OUT, name), fullPage: true });
        const issues = [];
        if (errors.length) issues.push(`console errors: ${errors.join(' | ')}`);
        if (katexErrors) issues.push(`${katexErrors} KaTeX error(s)`);
        if (overflow > 1) issues.push(`horizontal overflow of ${overflow}px`);
        const tagged = await overlappingTags(page);
        if (tagged.length) issues.push(`equation number over its formula: ${tagged.join(', ')}`);
        if (await page.locator('details.derivation').count()) {
          await page.evaluate(() => document.querySelectorAll('details.derivation').forEach((d) => { d.open = true; }));
          await page.waitForTimeout(300);
          const clipped = await page.evaluate(() => [...document.querySelectorAll('.step-math .katex-display')]
            .filter((d) => d.scrollWidth > d.clientWidth + 1).length);
          await page.screenshot({ path: join(OUT, name.replace(/\.png$/, '-open.png')), fullPage: true });
          const taggedOpen = (await overlappingTags(page)).filter((t) => !tagged.includes(t));
          if (taggedOpen.length) issues.push(`equation number over its formula (toggles open): ${taggedOpen.join(', ')}`);
          if (clipped && vpName === 'desktop') issues.push(`${clipped} derivation step(s) wider than their column`);
          else if (clipped) console.log(`  ${name}: ${clipped} step(s) scroll sideways at phone width`);
        }
        problems += issues.length;
        console.log(`${issues.length ? '✗' : '✓'} ${name}${issues.length ? `\n    ${issues.join('\n    ')}` : ''}`);
        await context.close();
      }
    }
  }
});
if (problems) {
  console.error(`\n${problems} problem(s) found.`);
  process.exit(1);
}
