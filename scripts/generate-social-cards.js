'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('@playwright/test');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'assets', 'social');
const games = [
    ['pendulum', "Newton's Calm Pendulum", 'Motion · Sound', 'pendulum'],
    ['bubbles', 'Bubble Wrap', 'Sensory · Touch', 'bubbles'],
    ['typewriter', 'Typewriter', 'Creative · Keyboard', 'typewriter'],
    ['shatter', 'Shatter Glass', 'Sensory · Surprise', 'shatter'],
    ['pond', 'Zen Pond', 'Motion · Sound', 'pond'],
    ['garden', 'Zen Garden', 'Sensory · Creative', 'garden'],
    ['slime', 'Slime Simulator', 'Motion · Touch', 'slime'],
    ['breathe', 'Breathe', 'Motion · Breath', 'breathe'],
    ['flow', 'Flow', 'Motion · Creative', 'flow'],
    ['ripples', 'Ripples', 'Sensory · Water', 'ripples'],
    ['sandfall', 'Sandfall', 'Sensory · Creative', 'sandfall'],
    ['constellations', 'Constellations', 'Creative · Night sky', 'constellations']
];

const pageStyles = `
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body { font-family: "Avenir Next", "Segoe UI", system-ui, sans-serif; color: #f8fafc; background: #0b1726; }
  .card { position: relative; width: 1200px; height: 630px; overflow: hidden; background: radial-gradient(circle at 76% 28%, rgba(45,212,191,.17), transparent 38%), linear-gradient(135deg, #0c1b2b, #08131f 70%); }
  .card::after { content: ""; position: absolute; inset: 0; background: radial-gradient(circle at 50% 50%, transparent 45%, rgba(0,0,0,.38)); pointer-events: none; }
  .copy { position: absolute; left: 72px; top: 92px; width: 510px; z-index: 2; }
  .brand { display: flex; align-items: center; gap: 14px; color: #99f6e4; font-size: 21px; font-weight: 650; letter-spacing: .12em; text-transform: uppercase; }
  .mark { display: grid; width: 48px; height: 48px; place-items: center; border: 1px solid rgba(94,234,212,.32); border-radius: 14px; background: rgba(45,212,191,.08); font-size: 25px; }
  h1 { margin: 62px 0 22px; font-size: 74px; line-height: .98; letter-spacing: -.055em; font-weight: 550; }
  .tag { color: #5eead4; font-size: 19px; font-weight: 650; letter-spacing: .16em; text-transform: uppercase; }
  .desc { margin-top: 26px; color: #a9bacd; font-size: 25px; line-height: 1.45; }
  .preview { position: absolute; right: 54px; top: 74px; width: 550px; height: 482px; z-index: 1; transform: rotate(1.5deg); }
  .preview svg { display: block; width: 100%; height: 100%; object-fit: cover; border: 1px solid rgba(148,163,184,.22); border-radius: 28px; box-shadow: 0 34px 80px rgba(0,0,0,.42); }
  .footer { position: absolute; left: 72px; bottom: 58px; color: #6f8399; font-size: 18px; letter-spacing: .14em; text-transform: uppercase; }
  .gallery .copy { width: 580px; }
  .gallery h1 { font-size: 70px; }
  .collage { position: absolute; right: 44px; top: 62px; width: 520px; height: 520px; display: grid; grid-template-columns: 1fr 1fr; gap: 14px; transform: rotate(-1deg); }
  .collage svg { width: 100%; height: 100%; border: 1px solid rgba(148,163,184,.2); border-radius: 22px; box-shadow: 0 20px 45px rgba(0,0,0,.3); }
  .collage svg:first-child { grid-column: 1 / -1; }
`;

function namespaceSvg(svg, prefix) {
    return svg
        .replace(/id="([^"]+)"/g, (_, id) => `id="${prefix}-${id}"`)
        .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${prefix}-${id})`)
        .replace(/href="#([^"]+)"/g, (_, id) => `href="#${prefix}-${id}"`)
        .replace(/aria-labelledby="([^"]+)"/g, (_, ids) => `aria-labelledby="${ids.split(/\s+/).map((id) => `${prefix}-${id}`).join(' ')}"`);
}

function documentFor(title, tag, description, svg, gallery = false) {
    return `<!doctype html><html><head><meta charset="utf-8"><style>${pageStyles}</style></head><body><main class="card ${gallery ? 'gallery' : ''}"><div class="copy"><div class="brand"><span class="mark">◌</span>Newton's Calm</div><h1>${title}</h1><div class="tag">${tag}</div><div class="desc">${description}</div></div>${gallery ? `<div class="collage">${svg}</div>` : `<div class="preview">${svg}</div>`}<div class="footer">Small moments, softly made.</div></main></body></html>`;
}

async function main() {
    fs.mkdirSync(output, { recursive: true });
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
        for (const [slug, title, tag, preview] of games) {
            const svg = fs.readFileSync(path.join(root, 'assets', 'previews', `${preview}.svg`), 'utf8');
            await page.setContent(documentFor(title, tag, 'A quiet place to pause, play, and reset.', svg));
            await page.locator('.card').screenshot({ path: path.join(output, `${slug}.png`) });
            console.log(`Created assets/social/${slug}.png`);
        }

        const collage = ['pond', 'breathe', 'garden', 'constellations'].map((slug) =>
            namespaceSvg(fs.readFileSync(path.join(root, 'assets', 'previews', `${slug}.svg`), 'utf8'), slug)).join('');
        await page.setContent(documentFor('Relaxing Games for a Quieter Moment', 'Twelve free browser toys', 'No scores. No rush. Just calm.', collage, true));
        await page.locator('.card').screenshot({ path: path.join(root, 'assets', 'social-card.png') });
        console.log('Created assets/social-card.png');
    } finally {
        await browser.close();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
