'use strict';

const { test, expect } = require('@playwright/test');
const { expectClean, openPage } = require('./helpers');

test('water pointer coordinates are normalized to canvas-local pixels', async ({ page }) => {
  const monitor = await openPage(page, 'games/water.html');
  await page.locator('#motion-toggle').click();
  await expect(page.locator('#motion-toggle')).toHaveAttribute('aria-pressed', 'true');

  const canvas = page.locator('#waterCanvas');
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.click(box.x + 40, box.y + 40);
  const ripple = await page.evaluate('toy.ripples[toy.ripples.length - 1]');

  expect(ripple).toBeTruthy();
  expect(Math.abs(ripple.x - 40), 'ripple x coordinate').toBeLessThanOrEqual(2);
  expect(Math.abs(ripple.y - 40), 'ripple y coordinate').toBeLessThanOrEqual(2);
  expectClean(monitor);
});

test('garden drawing changes its layer, pointercancel ends dragging, and resize preserves content', async ({ page }) => {
  const monitor = await openPage(page, 'games/garden.html');
  await page.evaluate(() => {
    window.__gardenSandResets = 0;
    const originalInitSand = toy.initSand.bind(toy);
    toy.initSand = () => {
      window.__gardenSandResets++;
      return originalInitSand();
    };
    window.__gardenBefore = toy.layerCtx.getImageData(0, 0, toy.layer.width, toy.layer.height).data.slice();
  });

  const canvas = page.locator('#gardenCanvas');
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box.x + 120, box.y + 120);
  await page.mouse.down();
  await page.mouse.move(box.x + 240, box.y + 190, { steps: 8 });
  await page.mouse.up();

  const changedPixels = await page.evaluate(() => {
    const after = toy.layerCtx.getImageData(0, 0, toy.layer.width, toy.layer.height).data;
    let changed = 0;
    for (let i = 0; i < after.length; i += 4) {
      if (after[i] !== window.__gardenBefore[i] || after[i + 1] !== window.__gardenBefore[i + 1] ||
          after[i + 2] !== window.__gardenBefore[i + 2]) changed++;
    }
    return changed;
  });
  expect(changedPixels, 'raking should alter the offscreen layer').toBeGreaterThan(100);

  const dragState = await page.evaluate(() => {
    const canvas = document.getElementById('gardenCanvas');
    const rect = canvas.getBoundingClientRect();
    const eventOptions = {
      bubbles: true,
      pointerId: 91,
      pointerType: 'touch',
      clientX: rect.left + 100,
      clientY: rect.top + 100,
      buttons: 1
    };
    canvas.dispatchEvent(new PointerEvent('pointerdown', eventOptions));
    const during = { isRaking: toy.isRaking, activePointerId: toy.activePointerId };
    window.dispatchEvent(new PointerEvent('pointercancel', { ...eventOptions, buttons: 0 }));
    return { during, after: { isRaking: toy.isRaking, activePointerId: toy.activePointerId } };
  });
  expect(dragState.during).toEqual({ isRaking: true, activePointerId: 91 });
  expect(dragState.after).toEqual({ isRaking: false, activePointerId: null });

  await page.setViewportSize({ width: 1100, height: 700 });
  await expect.poll(() => page.evaluate('toy.layer.width')).toBe(1100);
  await expect.poll(() => page.evaluate('toy.layer.height')).toBe(700);
  const resizedLayer = await page.evaluate(() => {
    const pixels = toy.layerCtx.getImageData(0, 0, toy.layer.width, toy.layer.height).data;
    let opaquePixels = 0;
    let checksum = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] === 255) opaquePixels++;
      checksum = (checksum + pixels[i] + pixels[i + 1] * 3 + pixels[i + 2] * 7) % 1000000007;
    }
    return { opaquePixels, totalPixels: pixels.length / 4, checksum, sandResets: window.__gardenSandResets };
  });
  expect(resizedLayer.opaquePixels).toBe(resizedLayer.totalPixels);
  expect(resizedLayer.checksum).toBeGreaterThan(0);
  expect(resizedLayer.sandResets, 'resize should copy the old layer, not re-seed sand').toBe(0);
  expectClean(monitor);
});
