'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SITE_ROOT = path.join(ROOT, 'public');
const IGNORED_DIRECTORIES = new Set(['.git', 'node_modules', 'playwright-report', 'test-results']);
const failures = [];

function walk(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && IGNORED_DIRECTORIES.has(entry.name)) continue;
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walk(target));
    else if (entry.isFile()) files.push(target);
  }
  return files;
}

function displayPath(file) {
  return path.relative(ROOT, file) || file;
}

function checkJavaScript(file) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || 'Unknown syntax error').trim();
    failures.push(`${displayPath(file)}: ${detail}`);
  }
}

function isExternalReference(value) {
  return /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value);
}

function checkReference(htmlFile, source, match, value) {
  const reference = value.trim();
  if (!reference || isExternalReference(reference)) return;

  const pathname = reference.split(/[?#]/, 1)[0].replace(/&amp;/gi, '&');
  if (!pathname) return;

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (_) {
    failures.push(`${displayPath(htmlFile)}:${lineOf(source, match.index)}: malformed local reference "${reference}"`);
    return;
  }

  if (decoded.includes('\0') || decoded.includes('\\')) {
    failures.push(`${displayPath(htmlFile)}:${lineOf(source, match.index)}: unsafe local reference "${reference}"`);
    return;
  }

  const target = decoded.startsWith('/')
    ? path.resolve(SITE_ROOT, decoded.replace(/^\/+/, ''))
    : path.resolve(path.dirname(htmlFile), decoded);
  const relative = path.relative(SITE_ROOT, target);
  const outsideRoot = relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative);
  let exists = false;
  if (!outsideRoot) {
    try {
      const stat = fs.statSync(target);
      exists = stat.isFile() || (stat.isDirectory() && fs.statSync(path.join(target, 'index.html')).isFile());
    } catch (_) {
      exists = false;
    }
  }

  if (outsideRoot || !exists) {
    failures.push(`${displayPath(htmlFile)}:${lineOf(source, match.index)}: missing local reference "${reference}"`);
  }
}

function lineOf(source, offset) {
  return source.slice(0, offset).split('\n').length;
}

function checkSeo(file) {
  const source = fs.readFileSync(file, 'utf8');
  const label = displayPath(file);
  const title = source.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '';
  const description = source.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1]?.trim() || '';
  const canonical = source.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1]?.trim() || '';
  const h1Count = (source.match(/<h1\b/gi) || []).length;
  const ids = [...source.matchAll(/\bid=["']([^"']+)["']/gi)].map((match) => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);

  if (!title || title.length < 20 || title.length > 75) failures.push(`${label}: title should be 20-75 characters`);
  if (description.length < 70 || description.length > 180) failures.push(`${label}: description should be 70-180 characters`);
  if (!canonical) failures.push(`${label}: missing canonical link`);
  if (h1Count !== 1) failures.push(`${label}: expected exactly one h1, found ${h1Count}`);
  if (duplicates.length) failures.push(`${label}: duplicate IDs: ${[...new Set(duplicates)].join(', ')}`);
  if (!/<meta\s+property="og:title"\s+content="[^"]+"/i.test(source)) failures.push(`${label}: missing og:title`);
  if (!/<meta\s+property="og:image"\s+content="[^"]+"/i.test(source)) failures.push(`${label}: missing og:image`);
  if (!/<link\s+rel="manifest"\s+href="[^"]*manifest\.webmanifest"/i.test(source)) failures.push(`${label}: missing web manifest link`);

  const nav = source.match(/<nav\b[^>]*id=["']nav-bar["'][^>]*>([\s\S]*?)<\/nav>/i)?.[1] || '';
  const navLinks = (nav.match(/<a\b/gi) || []).length;
  const currentLinks = (nav.match(/aria-current=["']page["']/gi) || []).length;
  if (navLinks !== 13) failures.push(`${label}: expected 13 navigation links, found ${navLinks}`);
  if (currentLinks !== 1) failures.push(`${label}: expected one aria-current page link`);

  const structuredData = [...source.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  if (!structuredData.length) {
    failures.push(`${label}: missing JSON-LD structured data`);
  } else {
    structuredData.forEach((match, index) => {
      try {
        JSON.parse(match[1]);
      } catch (error) {
        failures.push(`${label}: invalid JSON-LD block ${index + 1}: ${error.message}`);
      }
    });
  }
}

function checkHtml(file) {
  const source = fs.readFileSync(file, 'utf8');
  const tagPattern = /<[a-z][^>]*>/gi;
  const attributePattern = /(?:^|\s)(src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
  let tagMatch;

  while ((tagMatch = tagPattern.exec(source)) !== null) {
    const tag = tagMatch[0];
    attributePattern.lastIndex = 0;
    let match;
    while ((match = attributePattern.exec(tag)) !== null) {
      const value = match[2] ?? match[3] ?? match[4] ?? '';
      checkReference(file, source, { index: tagMatch.index + match.index }, value);
    }
  }
}

const projectFiles = walk(ROOT);
const siteFiles = walk(SITE_ROOT);
const javascriptFiles = projectFiles.filter((file) => file.endsWith('.js'));
const htmlFiles = siteFiles.filter((file) => file.endsWith('.html'));
const contentPages = htmlFiles.filter((file) => {
  const directory = path.dirname(file);
  return file === path.join(SITE_ROOT, 'index.html') || directory === path.join(SITE_ROOT, 'games');
});

for (const file of javascriptFiles) checkJavaScript(file);
for (const file of htmlFiles) checkHtml(file);
for (const file of contentPages) checkSeo(file);

try {
  const manifest = JSON.parse(fs.readFileSync(path.join(SITE_ROOT, 'manifest.webmanifest'), 'utf8'));
  if (!manifest.name || !manifest.start_url || !Array.isArray(manifest.icons) || !manifest.icons.length) {
    failures.push('public/manifest.webmanifest: missing required app metadata');
  } else {
    for (const icon of manifest.icons) {
      if (!icon.src || !fs.existsSync(path.join(SITE_ROOT, icon.src.replace(/^\.\//, '')))) {
        failures.push(`public/manifest.webmanifest: missing icon ${icon.src || '(unknown)'}`);
      }
    }
  }
} catch (error) {
  failures.push(`public/manifest.webmanifest: ${error.message}`);
}

if (!fs.existsSync(path.join(SITE_ROOT, 'robots.txt'))) failures.push('public/robots.txt: missing');

if (failures.length) {
  console.error('Checks failed:\n');
  for (const failure of failures) console.error(`  ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`Checked ${javascriptFiles.length} JavaScript files and ${contentPages.length} content pages (${htmlFiles.length - contentPages.length} redirects).`);
}
