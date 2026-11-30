'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const pages = [
  'index.html',
  'games/pendulum.html',
  'games/bubbles.html',
  'games/typewriter.html',
  'games/shatter.html',
  'games/water.html',
  'games/garden.html',
  'games/slime.html',
  'games/breathe.html',
  'games/flow.html',
  'games/ripples.html',
  'games/sandfall.html',
  'games/constellations.html'
];

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'calm-seo-'));
  fs.mkdirSync(path.join(root, 'tools'));
  fs.mkdirSync(path.join(root, 'public', 'games'), { recursive: true });
  fs.copyFileSync(path.resolve(__dirname, '../../tools/generate-seo.js'), path.join(root, 'tools/generate-seo.js'));
  for (const page of pages) {
    const reference = path.basename(page);
    const image = page === 'index.html'
      ? 'assets/social/gallery.png'
      : page === 'games/water.html'
        ? '../assets/social/pond.png'
        : '../assets/social/gallery.png';
    fs.writeFileSync(path.join(root, 'public', page), `<!doctype html><html><head><link rel="canonical" href="${reference}" /><meta property="og:url" content="${reference}" /><meta property="og:image" content="${image}" /><meta name="twitter:image" content="${image}" /><script type="application/ld+json">{"@type":"WebPage","url":"${reference}"}</script></head><body></body></html>`);
  }
  return root;
}

test('SEO generator absolutizes nested metadata and writes sitemap/robots', () => {
  const root = fixture();
  try {
    const result = spawnSync(process.execPath, [path.join(root, 'tools/generate-seo.js')], {
      env: { ...process.env, SITE_URL: 'https://calm.example.com/' },
      encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr);
    const homepage = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
    assert.match(homepage, /rel="canonical" href="https:\/\/calm\.example\.com\/index\.html"/);
    assert.match(homepage, /property="og:url" content="https:\/\/calm\.example\.com\/index\.html"/);
    assert.match(homepage, /property="og:image" content="https:\/\/calm\.example\.com\/assets\/social\/gallery\.png"/);
    assert.match(homepage, /"url":"https:\/\/calm\.example\.com\/index\.html"/);
    const pond = fs.readFileSync(path.join(root, 'public/games/water.html'), 'utf8');
    assert.match(pond, /rel="canonical" href="https:\/\/calm\.example\.com\/games\/water\.html"/);
    assert.match(pond, /property="og:image" content="https:\/\/calm\.example\.com\/assets\/social\/pond\.png"/);
    assert.match(pond, /"url":"https:\/\/calm\.example\.com\/games\/water\.html"/);

    const sitemap = fs.readFileSync(path.join(root, 'public/sitemap.xml'), 'utf8');
    assert.equal((sitemap.match(/<url>/g) || []).length, 13);
    assert.match(sitemap, /<loc>https:\/\/calm\.example\.com\/games\/pendulum\.html<\/loc>/);
    const robots = fs.readFileSync(path.join(root, 'public/robots.txt'), 'utf8');
    assert.match(robots, /^User-agent: \*$/m);
    assert.match(robots, /Sitemap: https:\/\/calm\.example\.com\/sitemap\.xml/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('SEO generator refuses to ship placeholder or missing production URLs', () => {
  const root = fixture();
  try {
    const missing = spawnSync(process.execPath, [path.join(root, 'tools/generate-seo.js')], {
      env: { ...process.env, SITE_URL: '' },
      encoding: 'utf8'
    });
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /SITE_URL is required/);

    const invalid = spawnSync(process.execPath, [path.join(root, 'tools/generate-seo.js')], {
      env: { ...process.env, SITE_URL: 'not-a-url' },
      encoding: 'utf8'
    });
    assert.notEqual(invalid.status, 0);
    assert.match(invalid.stderr, /valid absolute/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
