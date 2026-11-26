'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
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
    { file: 'pendulum.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'bubbles.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'typewriter.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'shatter.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'water.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'garden.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'slime.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'breathe.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'flow.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'ripples.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'sandfall.html', priority: '0.8', changefreq: 'monthly' },
    { file: 'constellations.html', priority: '0.8', changefreq: 'monthly' }
];

const escapeXml = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

for (const { file } of pages) {
    const filename = path.join(root, file);
    let html = fs.readFileSync(filename, 'utf8');
    const absolutePage = `${siteUrl}/${file}`;
    const socialReference = html.match(/<meta\s+property="og:image"\s+content="([^"]*)"/i)?.[1] || 'assets/social-card.png';
    const absoluteSocial = new URL(socialReference, `${siteUrl}/${file}`).href;

    html = html.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/i, `$1${absolutePage}$2`);
    html = html.replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/i, `$1${absolutePage}$2`);
    html = html.replace(/(<meta\s+property="og:image"\s+content=")[^"]*(")/i, `$1${absoluteSocial}$2`);
    html = html.replace(/(<meta\s+name="twitter:image"\s+content=")[^"]*(")/i, `$1${absoluteSocial}$2`);

    for (const page of pages) {
        const urlPattern = new RegExp(`("(?:url|item)"\\s*:\\s*")${page.file.replace('.', '\\.')}(")`, 'g');
        html = html.replace(urlPattern, `$1${siteUrl}/${page.file}$2`);
    }

    fs.writeFileSync(filename, html);
}

const lastmod = new Date().toISOString().slice(0, 10);
const urls = pages.map(({ file, priority, changefreq }) => `  <url>\n    <loc>${escapeXml(`${siteUrl}/${file}`)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`).join('\n');

fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
fs.writeFileSync(path.join(root, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);

console.log(`SEO metadata generated for ${siteUrl}`);
console.log(`Updated ${pages.length} pages, sitemap.xml, and robots.txt.`);
