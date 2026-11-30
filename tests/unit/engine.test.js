'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { GameEngine } = require('../../public/scripts/core/engine');
const {
  FakeEventTarget,
  createCanvas,
  installFakeRaf,
  withGlobals
} = require('../helpers/browser');

test('GameEngine starts once, runs fixed updates, stops RAF, and destroys listeners', () => {
  const raf = installFakeRaf();
  const canvas = createCanvas(320, 180, { setTransform() {} });
  const document = new FakeEventTarget();
  document.hidden = false;
  document.querySelector = (selector) => selector === 'canvas' ? canvas : null;
  const window = new FakeEventTarget();
  window.innerWidth = 320;
  window.innerHeight = 180;
  window.devicePixelRatio = 1;
  window.matchMedia = () => ({ matches: false });

  let observerDisconnected = false;
  class FakeResizeObserver {
    observe() {}
    disconnect() {
      observerDisconnected = true;
    }
  }

  const toy = {
    animated: true,
    engine: null,
    initCount: 0,
    destroyCount: 0,
    interruptCount: 0,
    updates: [],
    init() {
      this.initCount++;
    },
    resize() {},
    update(dt) {
      this.updates.push(dt);
    },
    draw() {},
    handleInterrupt() {
      this.interruptCount++;
    },
    handleKeyDown() {},
    handleKeyUp() {},
    handlePointerDown() {},
    handlePointerMove() {},
    handlePointerUp() {},
    destroy() {
      this.destroyCount++;
    }
  };

  withGlobals({
    window,
    document,
    ResizeObserver: FakeResizeObserver,
    requestAnimationFrame: raf.requestAnimationFrame,
    cancelAnimationFrame: raf.cancelAnimationFrame
  }, () => {
    const engine = new GameEngine(toy);
    assert.equal(engine.start(), true);
    assert.equal(engine.start(), false, 'a second start is a no-op');
    assert.equal(toy.initCount, 1, 'toy initialization happens once');
    assert.equal(raf.pending, 1, 'only one animation frame is scheduled');

    raf.flush(0);
    assert.equal(toy.updates.length, 0, 'the first frame only establishes its timestamp');
    assert.equal(raf.pending, 1);
    raf.flush(1000);
    assert.deepEqual(toy.updates, [1, 1, 1, 1, 1, 1], '100 ms advances six fixed 60 Hz frame-unit updates');
    assert.equal(raf.pending, 1, 'the loop keeps exactly one pending frame');

    engine.stop();
    assert.equal(engine.isRunning, false);
    assert.equal(raf.pending, 0, 'stop cancels the pending frame');
    assert.ok(raf.cancelled.length >= 1);

    engine.destroy();
    assert.equal(observerDisconnected, true);
    assert.equal(document.totalListenerCount(), 0);
    assert.equal(window.totalListenerCount(), 0);
    assert.equal(canvas.totalListenerCount(), 0);
    assert.equal(toy.destroyCount, 1);
    assert.equal(toy.engine, null);
    assert.equal(engine.start(), false, 'a destroyed engine cannot restart');

    engine.destroy();
    assert.equal(toy.destroyCount, 1, 'destroy is idempotent');
  });
});

test('event-driven toys do not schedule an animation loop', () => {
  const raf = installFakeRaf();
  const canvas = createCanvas(200, 200, { setTransform() {} });
  const document = new FakeEventTarget();
  document.hidden = false;
  document.querySelector = (selector) => selector === 'canvas' ? canvas : null;
  const window = new FakeEventTarget();
  window.innerWidth = 200;
  window.innerHeight = 200;
  window.matchMedia = () => ({ matches: false });

  const toy = {
    animated: false,
    init() {}, resize() {}, update() {}, draw() {}, handleInterrupt() {},
    handleKeyDown() {}, handleKeyUp() {}, destroy() {}
  };

  withGlobals({
    window,
    document,
    ResizeObserver: undefined,
    requestAnimationFrame: raf.requestAnimationFrame,
    cancelAnimationFrame: raf.cancelAnimationFrame
  }, () => {
    const engine = new GameEngine(toy);
    engine.start();
    assert.equal(engine.isRunning, true);
    assert.equal(engine.animate, false);
    assert.equal(raf.pending, 0);
    engine.destroy();
  });
});
