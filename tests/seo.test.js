'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const pages = ['index.html', 'pendulum.html', 'bubbles.html', 'typewriter.html', 'shatter.html', 'water.html', 'garden.html', 'slime.html', 'breathe.html', 'flow.html', 'ripples.html', 'sandfall.html', 'constellations.html'];

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'calm-seo-'));
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.copyFileSync(path.resolve(__dirname, '../scripts/generate-seo.js'), path.join(root, 'scripts/generate-seo.js'));
  for (const page of pages) {
    const image = page === 'water.html' ? 'assets/social/pond.png' : 'assets/social-card.png';
    fs.writeFileSync(path.join(root, page), `<!doctype html><html><head><link rel="canonical" href="${page}" /><meta property="og:url" content="${page}" /><meta property="og:image" content="${image}" /><meta name="twitter:image" content="${image}" /><script type="application/ld+json">{"@type":"WebPage","url":"${page}"}</script></head><body></body></html>`);
  }
  return root;
}

test('SEO generator absolutizes metadata and writes sitemap/robots', () => {
  const root = fixture();
  try {
    const result = spawnSync(process.execPath, [path.join(root, 'scripts/generate-seo.js')], {
      env: { ...process.env, SITE_URL: 'https://calm.example.com/' },
      encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr);
    const homepage = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.match(homepage, /rel="canonical" href="https:\/\/calm\.example\.com\/index\.html"/);
    assert.match(homepage, /property="og:url" content="https:\/\/calm\.example\.com\/index\.html"/);
    assert.match(homepage, /property="og:image" content="https:\/\/calm\.example\.com\/assets\/social-card\.png"/);
    assert.match(homepage, /"url":"https:\/\/calm\.example\.com\/index\.html"/);
    const pond = fs.readFileSync(path.join(root, 'water.html'), 'utf8');
    assert.match(pond, /property="og:image" content="https:\/\/calm\.example\.com\/assets\/social\/pond\.png"/);

    const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
    assert.equal((sitemap.match(/<url>/g) || []).length, 13);
    assert.match(sitemap, /<loc>https:\/\/calm\.example\.com\/pendulum\.html<\/loc>/);
    const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
    assert.match(robots, /^User-agent: \*$/m);
    assert.match(robots, /Sitemap: https:\/\/calm\.example\.com\/sitemap\.xml/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('SEO generator refuses to ship placeholder or missing production URLs', () => {
  const root = fixture();
  try {
    const missing = spawnSync(process.execPath, [path.join(root, 'scripts/generate-seo.js')], {
      env: { ...process.env, SITE_URL: '' },
      encoding: 'utf8'
    });
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /SITE_URL is required/);

    const invalid = spawnSync(process.execPath, [path.join(root, 'scripts/generate-seo.js')], {
      env: { ...process.env, SITE_URL: 'not-a-url' },
      encoding: 'utf8'
    });
    assert.notEqual(invalid.status, 0);
    assert.match(invalid.stderr, /valid absolute/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
