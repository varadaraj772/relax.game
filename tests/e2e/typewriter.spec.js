'use strict';

const { test, expect } = require('@playwright/test');
const { expectClean, expectPageBaseline, openPage } = require('./helpers');

test('Tab reaches navigation and Enter follows the focused link', async ({ page }) => {
  const monitor = await openPage(page, 'games/typewriter.html');
  await page.locator('#typewriter-paper').focus();
  const galleryLink = page.locator('#nav-bar a[href="../index.html"]');
  let reachedNavigation = false;

  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    if (await galleryLink.evaluate((element) => element === document.activeElement)) {
      reachedNavigation = true;
      break;
    }
  }

  expect(reachedNavigation, 'Tab order should reach the navigation').toBe(true);
  await expect(galleryLink).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/index\.html$/);
  await expectPageBaseline(page, 'index.html');
  expectClean(monitor);
});

test('punctuation, cursor, status, and clear controls work together', async ({ page }) => {
  const monitor = await openPage(page, 'games/typewriter.html');
  const paper = page.locator('#typewriter-paper');
  await expect(page.locator('.typewriter-cursor')).toHaveCount(1);
  await page.locator('.tw-key[data-key="!"]').click();
  await expect(paper).toHaveText('!');
  await expect(page.locator('.tw-status')).toHaveText('1 / 4000');

  await page.getByRole('button', { name: 'Clear typewriter page' }).click();
  await expect(paper).toHaveText('');
  await expect(page.locator('.typewriter-cursor')).toHaveCount(1);
  await expect(page.locator('.tw-status')).toHaveText('0 / 4000');
  expectClean(monitor);
});

test('on-screen keys and physical typing update the paper once per activation', async ({ page }) => {
  const monitor = await openPage(page, 'games/typewriter.html');
  const paper = page.locator('#typewriter-paper');

  await page.locator('.tw-key[data-key="Q"]').click();
  await expect(paper).toHaveText('Q');
  await paper.focus();
  await page.keyboard.type('az');
  await expect(paper).toHaveText('Qaz');

  const beforeEnter = Number(await paper.getAttribute('data-character-count'));
  const enterKey = page.locator('.tw-key[data-key="ENTER"]');
  await enterKey.focus();
  await page.keyboard.press('Enter');
  await expect(paper.locator('br')).toHaveCount(1);
  expect(Number(await paper.getAttribute('data-character-count'))).toBe(beforeEnter + 1);

  const beforeNativeKey = Number(await paper.getAttribute('data-character-count'));
  await page.locator('.tw-key[data-key="Q"]').focus();
  await page.keyboard.press('Enter');
  await expect(paper).toHaveText('QazQ');
  expect(Number(await paper.getAttribute('data-character-count'))).toBe(beforeNativeKey + 1);
  expectClean(monitor);
});
