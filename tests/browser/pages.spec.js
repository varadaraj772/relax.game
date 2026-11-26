'use strict';

const { test, expect } = require('@playwright/test');
const { expectClean, openPage } = require('./helpers');

const pages = [
  { filename: 'index.html', label: 'Gallery', canvas: false, motion: false },
  { filename: 'pendulum.html', label: 'Pendulum', canvas: true, motion: true },
  { filename: 'bubbles.html', label: 'Bubbles', canvas: false, motion: false },
  { filename: 'typewriter.html', label: 'Typewriter', canvas: false, motion: false },
  { filename: 'shatter.html', label: 'Shatter', canvas: true, motion: true },
  { filename: 'water.html', label: 'Pond', canvas: true, motion: true },
  { filename: 'garden.html', label: 'Garden', canvas: true, motion: false },
  { filename: 'slime.html', label: 'Slime', canvas: true, motion: true },
  { filename: 'breathe.html', label: 'Breathe', canvas: true, motion: true },
  { filename: 'flow.html', label: 'Flow', canvas: true, motion: true },
  { filename: 'ripples.html', label: 'Ripples', canvas: true, motion: true },
  { filename: 'sandfall.html', label: 'Sandfall', canvas: true, motion: true },
  { filename: 'constellations.html', label: 'Constellations', canvas: true, motion: true }
];

const viewports = [
  { label: 'desktop', width: 1280, height: 800 },
  { label: 'mobile', width: 390, height: 844 }
];

for (const viewport of viewports) {
  test.describe(`${viewport.label} page smoke tests`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const pageCase of pages) {
      test(`${pageCase.label} loads cleanly without overflow or unexpected external requests`, async ({ page }) => {
        const monitor = await openPage(page, pageCase.filename);
        await expect(page.locator('h1')).toBeVisible();
        await expect(page.locator('canvas')).toHaveCount(pageCase.canvas ? 1 : 0);
        await expect(page.locator('#motion-toggle')).toHaveCount(pageCase.motion ? 1 : 0);
        expectClean(monitor);
      });
    }
  });
}

test.describe('short landscape typewriter', () => {
  test.use({ viewport: { width: 667, height: 375 } });

  test('paper remains usable without document overflow', async ({ page }) => {
    const monitor = await openPage(page, 'typewriter.html');
    const paper = page.locator('#typewriter-paper');
    await expect(paper).toBeVisible();
    const height = await paper.evaluate((element) => element.clientHeight);
    expect(height, 'paper should retain a usable typing area').toBeGreaterThanOrEqual(120);
    await expect(page.locator('.tw-key').first()).toBeVisible();
    expectClean(monitor);
  });
});
