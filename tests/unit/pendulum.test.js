'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createCanvas, loadAppModule, withGlobals } = require('../helpers/browser');

function createToy(Pendulum, PendulumToy, pendulums, overrides = {}) {
  return Object.assign(Object.create(PendulumToy.prototype), {
    pendulums,
    draggedPendulum: null,
    SUBSTEPS: 12,
    GRAVITY: 0,
    DAMPING: 1,
    RESTITUTION: 1,
    COLLISION_SLOP: 0.002
  }, overrides);
}

test('overlapping pendulums exchange velocity through a stable contact impulse', () => {
  withGlobals({
    window: {
      innerWidth: 640,
      innerHeight: 480,
      audioManager: { playChime() {} }
    },
    document: { querySelector: () => createCanvas(640, 480) }
  }, () => {
    const { Pendulum, PendulumToy } = loadAppModule('games/pendulum');
    const left = new Pendulum(0, 0, 10, 100, 0);
    const right = new Pendulum(10, 0, 10, 100, 1);
    left.aVelocity = 0.1;
    right.aVelocity = -0.1;

    const toy = createToy(Pendulum, PendulumToy, [left, right]);
    toy.update(1);

    assert.ok(Math.abs(left.aVelocity + 0.1) < 1e-9, 'left pendulum receives the right velocity');
    assert.ok(Math.abs(right.aVelocity - 0.1) < 1e-9, 'right pendulum receives the left velocity');
    assert.ok(Math.hypot(right.x - left.x, right.y - left.y) >= 19.99, 'contact projection separates the spheres');
  });
});

test('a resting cradle does not jitter or gain energy', () => {
  withGlobals({
    window: { innerWidth: 640, innerHeight: 480, audioManager: { playChime() {} } },
    document: { querySelector: () => createCanvas(640, 480) }
  }, () => {
    const { Pendulum, PendulumToy } = loadAppModule('games/pendulum');
    const pendulums = Array.from({ length: 5 }, (_, index) => new Pendulum(index * 20, 0, 10, 100, index));
    const toy = createToy(Pendulum, PendulumToy, pendulums);
    for (let frame = 0; frame < 600; frame++) toy.update(1);

    for (const pendulum of pendulums) {
      assert.ok(Number.isFinite(pendulum.angle));
      assert.ok(Math.abs(pendulum.angle) < 1e-8, 'resting angle should remain settled');
      assert.ok(Math.abs(pendulum.aVelocity) < 1e-8, 'resting velocity should remain settled');
    }
  });
});

test('collision transfer stays bounded without explosive energy gain', () => {
  withGlobals({
    window: { innerWidth: 640, innerHeight: 480, audioManager: { playChime() {} } },
    document: { querySelector: () => createCanvas(640, 480) }
  }, () => {
    const { Pendulum, PendulumToy } = loadAppModule('games/pendulum');
    const pendulums = Array.from({ length: 5 }, (_, index) => new Pendulum(index * 20, 0, 10, 100, index));
    pendulums[0].aVelocity = 0.08;
    const toy = createToy(Pendulum, PendulumToy, pendulums);
    const initialEnergy = pendulums.reduce((sum, pendulum) => sum + 0.5 * pendulum.length * pendulum.length * pendulum.aVelocity * pendulum.aVelocity, 0);

    for (let frame = 0; frame < 600; frame++) toy.update(1);
    const finalEnergy = pendulums.reduce((sum, pendulum) => sum + 0.5 * pendulum.length * pendulum.length * pendulum.aVelocity * pendulum.aVelocity, 0);
    const maxSpeed = Math.max(...pendulums.map((pendulum) => Math.abs(pendulum.aVelocity)));

    assert.ok(finalEnergy <= initialEnergy * 1.002, 'contact solving should not add kinetic energy');
    assert.ok(maxSpeed <= 0.081, 'contact solving should not create explosive velocities');
    assert.ok(pendulums.every((pendulum) => Number.isFinite(pendulum.angle) && Number.isFinite(pendulum.aVelocity)));
  });
});

test('a right-side release transfers cleanly through the cradle', () => {
  withGlobals({
    window: { innerWidth: 1280, innerHeight: 800, audioManager: { playChime() {} } },
    document: { querySelector: () => createCanvas(1280, 800) }
  }, () => {
    const { Pendulum, PendulumToy } = loadAppModule('games/pendulum');
    const pendulums = Array.from({ length: 5 }, (_, index) => new Pendulum(500 + index * 70, 160, 35, 400, index));
    pendulums[4].angle = 0.45;
    for (const pendulum of pendulums) {
      pendulum.previousAngle = pendulum.angle;
      pendulum.updatePosition();
    }
    const toy = createToy(Pendulum, PendulumToy, pendulums, { GRAVITY: 0.8, DAMPING: 0.9999, RESTITUTION: 0.992 });
    const maxima = pendulums.map(() => 0);
    for (let frame = 0; frame < 240; frame++) {
      toy.update(1);
      pendulums.forEach((pendulum, index) => { maxima[index] = Math.max(maxima[index], Math.abs(pendulum.angle)); });
    }
    assert.ok(maxima[0] > 0.35, 'the far-left sphere should receive the swing');
    assert.ok(maxima[4] > 0.4, 'the released sphere should complete its initial swing');
    assert.ok(Math.max(maxima[1], maxima[2], maxima[3]) < 0.04, 'middle spheres should remain nearly still');
  });
});

test('damping is applied per frame rather than once per physics substep', () => {
  withGlobals({
    window: { innerWidth: 640, innerHeight: 480, audioManager: { playChime() {} } },
    document: { querySelector: () => createCanvas(640, 480) }
  }, () => {
    const { Pendulum, PendulumToy } = loadAppModule('games/pendulum');
    const pendulum = new Pendulum(0, 0, 10, 100, 0);
    pendulum.aVelocity = 0.1;
    const toy = createToy(Pendulum, PendulumToy, [pendulum], { DAMPING: 0.9999 });
    toy.update(1);
    assert.ok(Math.abs(pendulum.aVelocity - 0.09999) < 1e-9);
  });
});

test('render positions interpolate smoothly between fixed physics steps', () => {
  withGlobals({
    window: { innerWidth: 640, innerHeight: 480, audioManager: { playChime() {} } },
    document: { querySelector: () => createCanvas(640, 480) }
  }, () => {
    const { Pendulum } = loadAppModule('games/pendulum');
    const pendulum = new Pendulum(0, 0, 10, 100, 0);
    pendulum.previousAngle = 0;
    pendulum.angle = 0.1;
    pendulum.updateRenderPosition(0.5);
    assert.ok(Math.abs(pendulum.renderAngle - 0.05) < 1e-9);
    assert.ok(Math.abs(pendulum.renderX - 100 * Math.sin(0.05)) < 1e-9);
  });
});
