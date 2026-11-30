'use strict';

const { test, expect } = require('@playwright/test');

const games = ['pendulum', 'bubbles', 'typewriter', 'shatter', 'water', 'garden', 'slime', 'breathe', 'flow', 'ripples', 'sandfall', 'constellations'];

test('legacy game URLs redirect to the canonical game folder', async ({ page }) => {
  for (const game of games) {
    await page.goto(`/${game}.html?source=legacy#main-content`, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(new RegExp(`/games/${game}\\.html\\?source=legacy#main-content$`));
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#nav-bar a.active[aria-current="page"]')).toHaveCount(1);
  }
});
