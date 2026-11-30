'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { FakeCustomEvent, FakeEventTarget, loadAppModule, withGlobals } = require('../helpers/browser');

test('AudioManager is safe without AudioContext or accessible storage', () => {
  const window = new FakeEventTarget();
  Object.defineProperty(window, 'localStorage', {
    get() {
      throw new Error('Storage is unavailable');
    }
  });

  withGlobals({ window, CustomEvent: FakeCustomEvent }, () => {
    const { AudioManager } = loadAppModule('core/audio');
    const manager = new AudioManager();
    const events = [];
    window.addEventListener('calm:audiochange', (event) => events.push(event));

    assert.equal(manager.supported, false);
    assert.equal(manager.effectsVolume, 0.5);
    assert.equal(manager.ambienceVolume, 0.35);
    assert.equal(manager.init(), false);
    assert.doesNotThrow(() => manager.init());
    assert.doesNotThrow(() => manager.tone({}));
    assert.doesNotThrow(() => manager.noise({}));
    assert.doesNotThrow(() => manager.playPop());
    assert.doesNotThrow(() => manager.playShatter());
    assert.equal(manager.setMuted(true), true);
    assert.equal(manager.toggleMuted(), false);
    assert.equal(manager.muted, false);
    assert.equal(events.length, 2);
    assert.deepEqual(events.map((event) => event.detail), [
      { muted: true, supported: false, effectsVolume: 0.5, ambienceVolume: 0.35, ambienceEnabled: false, ambienceType: 'rain' },
      { muted: false, supported: false, effectsVolume: 0.5, ambienceVolume: 0.35, ambienceEnabled: false, ambienceType: 'rain' }
    ]);
  });
});
