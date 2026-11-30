'use strict';

const { test, expect } = require('@playwright/test');
const {
  expectClean,
  installManualRaf,
  openPage,
  settleManualRaf
} = require('./helpers');

test('pendulum starts from the keyboard and sound/motion controls work', async ({ page }) => {
  const monitor = await openPage(page, 'games/pendulum.html');
  await page.evaluate(() => {
    window.__initCount = 0;
    const original = toy.init.bind(toy);
    toy.init = () => {
      window.__initCount++;
      return original();
    };
  });

  const start = page.locator('#startBtn');
  await expect(start).toBeVisible();
  await start.focus();
  await expect(start).toBeFocused();
  await page.keyboard.press('Enter');

  expect(await page.evaluate('engine.isRunning')).toBe(true);
  expect(await page.evaluate('window.__initCount')).toBe(1);
  await expect(start).toBeHidden();

  const sound = page.locator('#sound-toggle');
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate('window.audioManager.muted')).toBe(true);
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');

  const motion = page.locator('#motion-toggle');
  await expect(motion).toBeVisible();
  await expect(motion).toHaveAttribute('aria-pressed', 'false');
  await motion.click();
  await expect(motion).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate('engine.paused')).toBe(true);
  await motion.click();
  await expect(motion).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate('engine.paused')).toBe(false);
  expectClean(monitor);
});

test('rapid double activation initializes once and runs only one update loop', async ({ page }) => {
  await installManualRaf(page);
  const monitor = await openPage(page, 'games/pendulum.html');
  await settleManualRaf(page);

  await page.evaluate(() => {
    window.__initCount = 0;
    window.__updateCount = 0;
    const originalInit = toy.init.bind(toy);
    const originalUpdate = toy.update.bind(toy);
    toy.init = () => {
      window.__initCount++;
      return originalInit();
    };
    toy.update = (dt) => {
      window.__updateCount++;
      return originalUpdate(dt);
    };
    const start = document.getElementById('startBtn');
    start.click();
    window.__afterFirstClick = {
      initCount: window.__initCount,
      isRunning: engine.isRunning
    };
    start.click();
  });

  expect(await page.evaluate('window.__afterFirstClick')).toEqual({ initCount: 1, isRunning: true });
  expect(await page.evaluate('window.__initCount')).toBe(1);
  await page.evaluate(() => {
    window.__runFrame(0);
    window.__runFrame(1000);
  });
  expect(await page.evaluate('window.__updateCount'), 'one 100 ms frame step sequence, not two').toBe(6);
  expectClean(monitor);
});

test('a deliberate drag releases with angular momentum', async ({ page }) => {
  const monitor = await openPage(page, 'games/pendulum.html');
  await page.locator('#startBtn').click();
  await page.locator('#motion-toggle').click();
  expect(await page.evaluate('engine.paused')).toBe(true);

  const ball = await page.evaluate(() => {
    const pendulum = toy.pendulums[toy.selectedIndex];
    return { x: pendulum.x, y: pendulum.y };
  });
  await page.mouse.move(ball.x, ball.y);
  await page.mouse.down();
  await page.mouse.move(ball.x + 150, ball.y + 35, { steps: 8 });
  await page.mouse.up();

  const velocity = await page.evaluate(() => Math.abs(toy.pendulums[toy.selectedIndex].aVelocity));
  expect(velocity, 'deliberate release should throw the selected sphere').toBeGreaterThan(0.001);
  expectClean(monitor);
});

test('only the outer spheres are pulled and keyboard launches use the correct side', async ({ page }) => {
  const monitor = await openPage(page, 'games/pendulum.html');
  await page.locator('#startBtn').click();
  await page.locator('#motion-toggle').click();

  const middle = await page.evaluate(() => {
    const pendulum = toy.pendulums[2];
    return { x: pendulum.renderX, y: pendulum.renderY };
  });
  await page.mouse.click(middle.x, middle.y);
  expect(await page.evaluate('toy.isDragging')).toBe(false);

  await page.locator('#gameCanvas').focus();
  await page.keyboard.press('ArrowLeft');
  expect(await page.evaluate('toy.selectedIndex')).toBe(0);
  expect(await page.evaluate('toy.pendulums[0].angle')).toBeLessThan(0);
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate('toy.selectedIndex')).toBe(4);
  expect(await page.evaluate('toy.pendulums[toy.NUM_BALLS - 1].angle')).toBeGreaterThan(0);
  expectClean(monitor);
});

test('activating a control outside the canvas does not start the pendulum', async ({ page }) => {
  const monitor = await openPage(page, 'games/pendulum.html');
  await page.evaluate(() => {
    window.__initCount = 0;
    const original = toy.init.bind(toy);
    toy.init = () => {
      window.__initCount++;
      return original();
    };
  });

  await page.locator('#sound-toggle').click();
  expect(await page.evaluate('engine.isRunning')).toBe(false);
  expect(await page.evaluate('window.__initCount')).toBe(0);
  expectClean(monitor);
});
