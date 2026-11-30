'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../public');
const siteUrl = (process.env.SITE_URL || '').trim().replace(/\/+$/, '');

if (!siteUrl) {
    console.error('SITE_URL is required. Example: SITE_URL=https://calm.example.com npm run seo');
    process.exit(1);
}

let parsed;
try {
    parsed = new URL(siteUrl);
} catch {
    console.error('SITE_URL must be a valid absolute http(s) URL.');
    process.exit(1);
}
if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    console.error('SITE_URL must use http or https.');
    process.exit(1);
}

const pages = [
    { file: 'index.html', priority: '1.0', changefreq: 'weekly' },
    { file: 'games/pendulum.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/bubbles.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/typewriter.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/shatter.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/water.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/garden.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/slime.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/breathe.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/flow.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/ripples.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/sandfall.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'games/constellations.html', priority: '0.8', changefreq: 'monthly' }
];

const escapeXml = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const isExternalReference = (value) => /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value);

for (const { file } of pages) {
    const filename = path.join(root, file);
    const pageUrl = new URL(file, `${siteUrl}/`);
    const absolutePage = pageUrl.href;
    let html = fs.readFileSync(filename, 'utf8');
    const socialReference = html.match(/<meta\s+property="og:image"\s+content="([^"]*)"/i)?.[1] || 'assets/social/gallery.png';
    const absoluteSocial = new URL(socialReference, pageUrl).href;

    html = html.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/i, `$1${absolutePage}$2`);
    html = html.replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/i, `$1${absolutePage}$2`);
    html = html.replace(/(<meta\s+property="og:image"\s+content=")[^"]*(")/i, `$1${absoluteSocial}$2`);
    html = html.replace(/(<meta\s+name="twitter:image"\s+content=")[^"]*(")/i, `$1${absoluteSocial}$2`);

    html = html.replace(/("(?:url|item)"\s*:\s*")([^"]+)(")/gi, (match, prefix, reference, suffix) => {
        if (isExternalReference(reference)) return match;
        return `${prefix}${new URL(reference, pageUrl).href}${suffix}`;
    });

    fs.writeFileSync(filename, html);
}

const lastmod = new Date().toISOString().slice(0, 10);
const urls = pages.map(({ file, priority, changefreq }) => `  <url>\n    <loc>${escapeXml(new URL(file, `${siteUrl}/`).href)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`).join('\n');

fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
fs.writeFileSync(path.join(root, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap.xml', `${siteUrl}/`).href}\n`);

console.log(`SEO metadata generated for ${siteUrl}`);
console.log(`Updated ${pages.length} pages, sitemap.xml, and robots.txt.`);
