'use strict';

const { test, expect } = require('@playwright/test');
const { expectClean, openPage } = require('./helpers');

test('bubbles pop with Enter, ignore scrolling, and reset to a fresh sheet', async ({ page }) => {
  const monitor = await openPage(page, 'games/bubbles.html');
  const bubbles = page.locator('button.bubble');
  const initialCount = await bubbles.count();
  expect(initialCount).toBeGreaterThan(0);

  const first = bubbles.first();
  await expect(first).toHaveAttribute('aria-pressed', 'false');
  await first.focus();
  await page.keyboard.press('Enter');
  await expect(first).toHaveClass(/popped/);
  await expect(first).toBeDisabled();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.bubble.popped')).toHaveCount(1);
  await expect(page.locator('.bubble-progress')).toHaveAttribute('aria-valuenow', '1');
  await expect(page.locator('.bubble-progress-text')).toHaveText(`1 / ${initialCount}`);

  const second = bubbles.nth(1);
  await second.hover();
  await page.mouse.wheel(0, 240);
  await page.waitForTimeout(100);
  await expect(page.locator('.bubble.popped')).toHaveCount(1);
  await expect(second).not.toHaveClass(/popped/);

  await page.locator('#reset-bubbles').click();
  await expect(bubbles).toHaveCount(initialCount);
  await expect(page.locator('.bubble.popped')).toHaveCount(0);
  await expect(bubbles.first()).toHaveAttribute('aria-pressed', 'false');
  await expect(bubbles.first()).toBeFocused();
  await expect(page.locator('.bubble-progress')).toHaveAttribute('aria-valuenow', '0');
  await expect(page.locator('.pop-ring, .pop-particle')).toHaveCount(0);
  expectClean(monitor);
});
