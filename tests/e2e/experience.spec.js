'use strict';

const { test, expect } = require('@playwright/test');
const { expectClean, openPage } = require('./helpers');

test('focus mode, settings, ambience, and sharing controls work', async ({ page }) => {
  const monitor = await openPage(page, 'games/pendulum.html');
  await page.getByRole('button', { name: 'Focus', exact: true }).click();
  await expect(page.locator('body')).toHaveClass(/focus-mode/);
  await expect(page.locator('#focus-exit')).toBeVisible();
  await page.locator('#focus-exit').click();
  await expect(page.locator('body')).not.toHaveClass(/focus-mode/);

  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.locator('#settings-panel')).toBeVisible();
  await expect(page.locator('#effects-volume')).toHaveValue('50');
  await expect(page.locator('#ambience-volume')).toHaveValue('35');
  await page.locator('#ambience-select').selectOption('breeze');
  expect(await page.evaluate('window.audioManager.ambienceType')).toBe('breeze');
  await page.locator('#ambience-toggle').check();
  expect(await page.evaluate('window.audioManager.ambienceEnabled')).toBe(true);
  await page.locator('#ambience-toggle').uncheck();
  await page.getByRole('button', { name: 'Close settings' }).click();
  await expect(page.locator('#settings-panel')).toBeHidden();

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  });
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect.poll(() => page.locator('#share-status').textContent()).not.toBe('');
  expectClean(monitor);
});

test('Typewriter drafts autosave and appear in gallery resume links', async ({ page }) => {
  const monitor = await openPage(page, 'games/typewriter.html');
  await page.locator('.tw-key[data-key="Q"]').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('calm-typewriter-draft'))).toBe('Q');
  await page.goto('/index.html');
  await expect(page.locator('#resume-section')).toBeVisible();
  await expect(page.locator('#resume-typewriter')).toBeVisible();
  await page.locator('#resume-typewriter').click();
  await expect(page.locator('#typewriter-paper')).toHaveText('Q');
  expectClean(monitor);
});

test('Garden snapshots autosave and can be resumed or cleared', async ({ page }) => {
  const monitor = await openPage(page, 'games/garden.html');
  const box = await page.locator('#gardenCanvas').boundingBox();
  await page.mouse.move(box.x + 150, box.y + 160);
  await page.mouse.down();
  await page.mouse.move(box.x + 280, box.y + 230, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => String(localStorage.getItem('calm-garden-draft')).startsWith('data:image/'))).toBe(true);

  await page.goto('/index.html');
  await expect(page.locator('#resume-garden')).toBeVisible();
  await page.locator('#resume-garden').click();
  await expect(page.locator('#gardenCanvas')).toBeVisible();
  await page.locator('#reset-garden-btn').click();
  expect(await page.evaluate(() => localStorage.getItem('calm-garden-draft'))).toBeNull();
  expectClean(monitor);
});

test('new games respond to their keyboard controls', async ({ page }) => {
  let monitor = await openPage(page, 'games/breathe.html');
  await page.locator('#breatheCanvas').focus();
  await page.keyboard.press('Space');
  expect(await page.evaluate('toy.running')).toBe(true);
  const pattern = await page.evaluate('toy.patternId');
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate('toy.patternId')).not.toBe(pattern);
  expectClean(monitor);

  monitor = await openPage(page, 'games/flow.html');
  await page.locator('#flowCanvas').focus();
  await page.keyboard.press('Space');
  expect(await page.evaluate('toy.pulses.length')).toBeGreaterThan(0);
  expectClean(monitor);

  monitor = await openPage(page, 'games/ripples.html');
  await page.locator('#ripplesCanvas').focus();
  await page.keyboard.press('Space');
  expect(await page.evaluate('toy.ripples.length')).toBeGreaterThan(0);
  await page.keyboard.press('Home');
  expect(await page.evaluate('toy.ripples.length')).toBe(0);
  expectClean(monitor);

  monitor = await openPage(page, 'games/sandfall.html');
  await expect.poll(() => page.evaluate(() => toy._renderCtx.getImageData(0, 0, 1, 1).data[3])).toBe(255);
  await page.locator('#sandfallCanvas').focus();
  await page.keyboard.press('Space');
  expect(await page.evaluate('toy.pouring || toy.isPouring')).toBe(true);
  await page.keyboard.press('1');
  expect(await page.evaluate('toy.paletteNumber')).toBe(1);
  await page.keyboard.press('c');
  expect(await page.evaluate('toy.sandCount')).toBe(0);
  expectClean(monitor);

  monitor = await openPage(page, 'games/constellations.html');
  await page.locator('#constellationsCanvas').focus();
  await page.keyboard.press('Space');
  expect(await page.evaluate('toy.stars.length')).toBe(1);
  await page.keyboard.press('Backspace');
  expect(await page.evaluate('toy.stars.length')).toBe(0);
  expectClean(monitor);
});

test('game pages expose useful how-to content', async ({ page }) => {
  const monitor = await openPage(page, 'games/flow.html');
  await page.locator('.toy-about summary').click();
  await expect(page.locator('.toy-about-body')).toBeVisible();
  await expect(page.locator('.toy-about-body h2')).toHaveText('How to play Flow');
  expectClean(monitor);
});

test('installed app shell works offline', async ({ page, context }) => {
  const monitor = await openPage(page, 'index.html');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: 'networkidle' });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1')).toHaveText('Relaxing games for a quieter moment.');
  await expect(page.locator('.game-card')).toHaveCount(12);
  await page.goto('/games/water.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#waterCanvas')).toBeVisible();
  await context.setOffline(false);
  expectClean(monitor);
});
