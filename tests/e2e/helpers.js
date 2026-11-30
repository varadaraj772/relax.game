'use strict';

const { expect } = require('@playwright/test');

const ORIGIN = 'http://127.0.0.1:4173';
const SUPPORT_WIDGET_HOSTS = ['buymeacoffee.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

function monitorPage(page) {
  const monitor = { pageErrors: [], consoleErrors: [], externalRequests: [] };
  page.on('pageerror', (error) => monitor.pageErrors.push(error.message));
  page.on('console', (message) => {
    const url = message.location().url || '';
    if (message.type() === 'error' && !SUPPORT_WIDGET_HOSTS.some((host) => url.includes(host))) {
      monitor.consoleErrors.push(message.text());
    }
  });
  page.on('request', (request) => {
    const url = new URL(request.url());
    const isSupportWidget = SUPPORT_WIDGET_HOSTS.some((host) => url.hostname.endsWith(host));
    if ((url.protocol === 'http:' || url.protocol === 'https:') && url.origin !== ORIGIN && !isSupportWidget) {
      monitor.externalRequests.push(request.url());
    }
  });
  return monitor;
}

async function expectPageBaseline(page, filename) {
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('#nav-bar a')).toHaveCount(13);
  await expect(page.locator('#nav-bar a.active[aria-current="page"]')).toHaveCount(1);
  const currentLink = page.locator('#nav-bar a.active[aria-current="page"]');
  const currentHref = await currentLink.getAttribute('href');
  expect(new URL(currentHref, page.url()).pathname).toBe(`/${filename}`);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  const iconHref = await page.locator('link[rel="icon"]').getAttribute('href');
  expect(new URL(iconHref, page.url()).pathname).toBe('/favicon.svg');
  if (filename === 'index.html') {
    await expect(page.locator('.game-card')).toHaveCount(12);
    await expect(page.locator('#sound-toggle')).toHaveCount(0);
  } else {
    await expect(page.locator('#sound-toggle')).toHaveCount(1);
  }

  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight
  }));
  expect(dimensions.scrollWidth, 'document should not overflow horizontally').toBeLessThanOrEqual(dimensions.clientWidth + 1);
  if (filename !== 'index.html') {
    expect(dimensions.scrollHeight, 'immersive toy should not overflow vertically').toBeLessThanOrEqual(dimensions.clientHeight + 1);
  }
}

async function openPage(page, filename) {
  const monitor = monitorPage(page);
  const response = await page.goto(`/${filename}`, { waitUntil: 'networkidle' });
  expect(response, `${filename} should return a document`).not.toBeNull();
  expect(response.ok(), `${filename} should load successfully`).toBeTruthy();
  await expectPageBaseline(page, filename);
  return monitor;
}

function expectClean(monitor) {
  expect(monitor.pageErrors, 'page errors').toEqual([]);
  expect(monitor.consoleErrors, 'console errors').toEqual([]);
  expect(monitor.externalRequests, 'external network requests').toEqual([]);
}

async function installManualRaf(page) {
  await page.addInitScript(() => {
    let nextId = 0;
    const callbacks = new Map();
    window.__rafCallbacks = callbacks;
    window.requestAnimationFrame = (callback) => {
      const id = ++nextId;
      callbacks.set(id, callback);
      return id;
    };
    window.cancelAnimationFrame = (id) => callbacks.delete(id);
    window.__runFrame = (timestamp) => {
      const frame = [...callbacks.values()];
      callbacks.clear();
      for (const callback of frame) callback(timestamp);
    };
  });
}

async function settleManualRaf(page) {
  await page.waitForTimeout(50);
  await page.evaluate(() => {
    window.__runFrame(0);
    window.__runFrame(16);
  });
}

module.exports = {
  expectClean,
  expectPageBaseline,
  installManualRaf,
  openPage,
  settleManualRaf
};
