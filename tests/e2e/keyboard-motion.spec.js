'use strict';

const { test, expect } = require('@playwright/test');
const { expectClean, openPage } = require('./helpers');

test('Shatter responds to Enter on the focused canvas', async ({ page }) => {
  const monitor = await openPage(page, 'games/shatter.html');
  await page.locator('#shatterCanvas').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate('toy.activeCracks.length')).toBe(1);
  expect(await page.evaluate('toy.crackCount')).toBe(1);
  expectClean(monitor);
});

test('Slime arrow pulling and Space squishing change toy state', async ({ page }) => {
  const monitor = await openPage(page, 'games/slime.html');
  const canvas = page.locator('#slimeCanvas');
  await canvas.focus();

  await page.keyboard.down('ArrowRight');
  expect(await page.evaluate('toy.keyboardRaking')).toBe(true);
  expect(await page.evaluate('toy.keyboardPointer.x')).toBeGreaterThan(640);
  await page.keyboard.up('ArrowRight');
  expect(await page.evaluate('toy.keyboardRaking')).toBe(false);
  expect(await page.evaluate('toy.keyboardPointer')).toBeNull();

  await page.keyboard.press('Space');
  const speed = await page.evaluate(() => Math.max(...toy.slimeVerts.map((vertex) => Math.hypot(vertex.vx, vertex.vy))));
  expect(speed, 'squishing should impart velocity to the slime vertices').toBeGreaterThan(0.05);
  expectClean(monitor);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('animated toys start paused and the motion button can resume them', async ({ page }) => {
    const monitor = await openPage(page, 'games/water.html');
    expect(await page.evaluate('engine.isRunning')).toBe(true);
    expect(await page.evaluate('engine.paused')).toBe(true);
    const motion = page.locator('#motion-toggle');
    await expect(motion).toHaveAttribute('aria-pressed', 'true');
    await motion.click();
    await expect(motion).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate('engine.paused')).toBe(false);
    expectClean(monitor);
  });
});

test('Garden stays event-driven and sound control updates its aria state', async ({ page }) => {
  const monitor = await openPage(page, 'games/garden.html');
  expect(await page.evaluate('engine.animate')).toBe(false);
  await page.evaluate(() => {
    window.__gardenUpdates = 0;
    const original = toy.update;
    toy.update = function update(...args) {
      window.__gardenUpdates++;
      return original.apply(this, args);
    };
  });
  await page.waitForTimeout(250);
  expect(await page.evaluate('window.__gardenUpdates')).toBe(0);

  const sound = page.locator('#sound-toggle');
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate('window.audioManager.muted')).toBe(true);
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  expectClean(monitor);
});
