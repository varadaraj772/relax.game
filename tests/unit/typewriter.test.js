'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadAppModule, withGlobals } = require('../helpers/browser');

function createToy() {
  return withGlobals({
    window: { innerWidth: 800, innerHeight: 600 },
    document: { querySelector: () => null, getElementById: () => null }
  }, () => {
    const { TypewriterToy } = loadAppModule('games/typewriter');
    const toy = new TypewriterToy();
    const inputs = [];
    toy.handleInput = (value) => inputs.push(value);
    return { toy, inputs };
  });
}

function keyEvent(key, target, overrides = {}) {
  return {
    key,
    target,
    isComposing: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    prevented: false,
    preventDefault() {
      this.prevented = true;
    },
    ...overrides
  };
}

test('Typewriter leaves Enter on navigation links alone', () => {
  const { toy, inputs } = createToy();
  const link = { closest: (selector) => selector.includes('a,') ? link : null };
  const event = keyEvent('Enter', link);

  toy.handleKeyDown(event);

  assert.deepEqual(inputs, []);
  assert.equal(event.prevented, false);
});

test('Typewriter intercepts printable keys from the body and paper', () => {
  const { toy, inputs } = createToy();
  const bodyEvent = keyEvent('a', { closest: () => null });
  const paperEvent = keyEvent('Z', { closest: () => null });

  toy.handleKeyDown(bodyEvent);
  toy.handleKeyDown(paperEvent);

  assert.deepEqual(inputs, ['a', 'Z']);
  assert.equal(bodyEvent.prevented, true);
  assert.equal(paperEvent.prevented, true);
});

test('Typewriter respects IME composition and native on-screen key activation', () => {
  const { toy, inputs } = createToy();
  const composing = keyEvent('x', { closest: () => null }, { isComposing: true });
  toy.handleKeyDown(composing);

  const keyButton = { closest: (selector) => selector === '.tw-key' ? keyButton : null };
  const enter = keyEvent('Enter', keyButton);
  const space = keyEvent(' ', keyButton);
  toy.handleKeyDown(enter);
  toy.handleKeyDown(space);

  assert.deepEqual(inputs, []);
  assert.equal(composing.prevented, false);
  assert.equal(enter.prevented, false);
  assert.equal(space.prevented, false);
});
