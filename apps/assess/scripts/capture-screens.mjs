import { chromium } from 'playwright';
import { mkdir } from 'fs/promises';

const base = process.argv[2] || 'http://127.0.0.1:5173';
const token = process.argv[3];
const outDir = process.argv[4] || '/opt/cursor/artifacts';

if (!token) {
  console.error('Usage: node capture-screens.mjs [baseUrl] <assessmentToken> [outDir]');
  process.exit(1);
}

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

await page.goto(`${base}/#/r/${token}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: `${outDir}/assess-01-welcome.png` });

await page.click('#start-btn');
await page.waitForTimeout(400);
await page.screenshot({ path: `${outDir}/assess-02-question.png` });

await page.click('.opt');
await page.waitForTimeout(400);
await page.screenshot({ path: `${outDir}/assess-03-question-selected.png` });

for (let i = 0; i < 8; i++) {
  const next = page.locator('#next-btn');
  if (await next.count()) {
    const opts = page.locator('.opt');
    const n = await opts.count();
    if (n) await opts.first().click();
    await next.click();
    await page.waitForTimeout(250);
  } else if (await page.locator('.opt').count()) {
    await page.locator('.opt').first().click();
    await page.waitForTimeout(250);
  }
}

await page.waitForSelector('#c-first', { timeout: 5000 });
await page.screenshot({ path: `${outDir}/assess-04-contact-gate.png` });

await page.fill('#c-first', 'Alex');
await page.fill('#c-email', 'demo-screenshot@example.com');
await page.click('#submit-btn');
await page.waitForSelector('.result-card', { timeout: 15000 });
await page.waitForTimeout(500);
await page.screenshot({ path: `${outDir}/assess-05-results.png` });

await browser.close();
console.log('Saved screenshots to', outDir);