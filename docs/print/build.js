// Render the one-page note and the prompt summary to PDF with headless Chromium.
// Usage (from the repository root): node docs/print/build.js
// The style matches the math project's report (Noto Sans KR from Google Fonts).
const path = require('path');
const { chromium } = require('playwright');

const docs = [
  ['note.html', 'note.pdf'],
  ['prompt-summary.html', 'prompt-summary.pdf'],
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [src, out] of docs) {
    await page.goto('file://' + path.join(__dirname, src), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const families = await page.evaluate(() =>
      [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family));
    if (!families.some(f => f.includes('Noto'))) throw new Error(src + ': web fonts did not load');
    await page.pdf({
      path: path.join(__dirname, out),
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: '<div style="width:100%;text-align:center;font-size:7.5pt;color:#000;font-family:sans-serif">- <span class="pageNumber"></span> -</div>',
    });
    console.log('wrote', out);
  }
  await browser.close();
})();
