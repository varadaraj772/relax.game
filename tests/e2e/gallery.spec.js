'use strict';

const { test, expect } = require('@playwright/test');
const { expectClean, openPage } = require('./helpers');

test('gallery exposes twelve semantic game cards and valid structured data', async ({ page }) => {
  const monitor = await openPage(page, 'index.html');
  await expect(page.locator('h1')).toHaveText('Relaxing games for a quieter moment.');
  await expect(page.locator('.game-card')).toHaveCount(12);
  await expect(page.locator('.game-card h3')).toHaveCount(12);
  await expect(page.locator('.game-card-link')).toHaveCount(12);
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  const socialImage = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(new URL(canonical, page.url()).pathname).toBe('/index.html');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /free relaxing games online/i);
  expect(new URL(socialImage, page.url()).pathname).toBe('/assets/social/gallery.png');
  await expect(page.locator('script[src*="cdnjs.buymeacoffee.com"]')).toHaveAttribute('data-slug', 'varadaraj2f');

  const schema = await page.evaluate(() => {
    const source = document.querySelector('script[type="application/ld+json"]').textContent;
    return JSON.parse(source);
  });
  const types = schema['@graph'].map((entry) => entry['@type']);
  expect(types).toEqual(expect.arrayContaining(['WebSite', 'WebPage', 'ItemList', 'FAQPage']));
  expect(schema['@graph'].find((entry) => entry['@type'] === 'ItemList').numberOfItems).toBe(12);

  const socialSlugs = ['pendulum', 'bubbles', 'typewriter', 'shatter', 'pond', 'garden', 'slime', 'breathe', 'flow', 'ripples', 'sandfall', 'constellations'];
  for (const slug of socialSlugs) {
    const response = await page.request.get(`/assets/social/${slug}.png`);
    expect(response.ok(), `${slug} social card should exist`).toBe(true);
  }

  for (const card of await page.locator('.game-card').all()) {
    await card.scrollIntoViewIfNeeded();
  }
  await expect.poll(() => page.locator('.game-card img').evaluateAll((images) =>
    images.every((image) => image.complete && image.naturalWidth > 0))).toBe(true);
  expectClean(monitor);
});

test('gallery filters work with keyboard and preserve all cards for All toys', async ({ page }) => {
  const monitor = await openPage(page, 'index.html');
  const motion = page.getByRole('button', { name: 'Motion', exact: true });
  await motion.focus();
  await page.keyboard.press('Enter');
  await expect(motion).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.game-card:visible')).toHaveCount(7);
  await expect(page.locator('#filter-status')).toHaveText('Showing 7 motion toys.');

  await page.getByRole('button', { name: 'Creative', exact: true }).click();
  await expect(page.locator('.game-card:visible')).toHaveCount(5);
  await page.getByRole('button', { name: 'All toys', exact: true }).click();
  await expect(page.locator('.game-card:visible')).toHaveCount(12);
  await expect(page.locator('#filter-status')).toHaveText('Showing all 12 toys.');
  expectClean(monitor);
});

test('gallery remains scrollable and navigable on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const monitor = await openPage(page, 'index.html');
  await expect(page.locator('.skip-link')).toHaveText('Skip to the gallery');
  await expect(page.locator('.featured-game')).toBeVisible();
  await page.locator('#games').scrollIntoViewIfNeeded();
  await expect(page.locator('.game-card').first()).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
  expect(dimensions.scrollHeight, 'gallery should scroll').toBeGreaterThan(dimensions.clientHeight);
  expectClean(monitor);
});
