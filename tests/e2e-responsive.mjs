import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}/daily-brief-study/`;

function startPreview() {
  const proc = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', 'preview', '--port', String(PORT), '--host', '127.0.0.1'], {
    stdio: 'pipe',
    shell: process.platform === 'win32',
  });
  return proc;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Preview server did not start in time');
}

async function launchBrowser() {
  for (const opts of [{ channel: 'msedge' }, { channel: 'chrome' }, {}]) {
    try {
      return await chromium.launch(opts);
    } catch {}
  }
  throw new Error('No Chromium/Edge/Chrome executable available for Playwright');
}

async function main() {
  const server = startPreview();
  try {
    await waitForServer(BASE_URL);
    const browser = await launchBrowser();
    const errors = [];
    const studyRequestsOnBriefing = [];

    const viewports = [
      { width: 320, height: 640 },
      { width: 360, height: 740 },
      { width: 390, height: 844 },
      { width: 420, height: 844 },
      { width: 1280, height: 800 },
    ];

    const routes = [
      { hash: '#/briefing', expectedPolarity: 'obsidian' },
      { hash: '#/briefing/market', expectedPolarity: 'obsidian' },
      { hash: '#/briefing/policy', expectedPolarity: 'obsidian' },
      { hash: '#/briefing/ai', expectedPolarity: 'obsidian' },
      { hash: '#/study', expectedPolarity: 'paper' },
      { hash: '#/study/business', expectedPolarity: 'paper' },
    ];

    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: vp });
      page.on('pageerror', (e) => errors.push(`${vp.width}px pageerror: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`${vp.width}px console.error: ${m.text()}`);
      });

      for (const rt of routes) {
        const isBriefing = rt.expectedPolarity === 'obsidian';
        const reqListener = (req) => {
          if (isBriefing && req.url().includes('/study/')) {
            studyRequestsOnBriefing.push(`${vp.width}px ${rt.hash}: ${req.url()}`);
          }
        };
        page.on('request', reqListener);

        await page.goto(`${BASE_URL}${rt.hash}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(250);

        const metrics = await page.evaluate(() => ({
          polarity: document.documentElement.dataset.polarity,
          iframeCount: document.querySelectorAll('iframe').length,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));

        page.off('request', reqListener);

        if (metrics.polarity !== rt.expectedPolarity) {
          throw new Error(`Polarity mismatch on ${rt.hash}: expected ${rt.expectedPolarity}, got ${metrics.polarity}`);
        }
        if (metrics.iframeCount !== 0) {
          throw new Error(`Found ${metrics.iframeCount} iframes on ${rt.hash}`);
        }
        if (metrics.scrollWidth > metrics.innerWidth) {
          throw new Error(
            `Horizontal overflow at ${vp.width}px on ${rt.hash}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
          );
        }
      }
      await page.close();
    }

    await browser.close();

    if (studyRequestsOnBriefing.length > 0) {
      throw new Error(`Briefing tab fetched study JSONs: ${studyRequestsOnBriefing.join('; ')}`);
    }
    if (errors.length > 0) {
      throw new Error(`Console/page errors detected:\n${errors.join('\n')}`);
    }

    console.log('[e2e-responsive] PASS: 5 viewports x 6 routes — 0 iframes, 0 horizontal overflow, 0 study requests on Briefing, 0 console errors.');
  } finally {
    server.kill();
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('[e2e-responsive] FAILED:', err);
  process.exit(1);
});
