'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createCanvas,
  createRecordingContext,
  loadAppModule,
  withGlobals
} = require('../helpers/browser');

test('Garden initializes opaque sand and resizes by blitting the previous layer', () => {
  const visibleContext = createRecordingContext();
  const visibleCanvas = createCanvas(320, 200, visibleContext);
  const document = {
    querySelector: () => visibleCanvas,
    getElementById: () => null,
    createElement(tag) {
      assert.equal(tag, 'canvas');
      return createCanvas(0, 0, createRecordingContext());
    }
  };

  withGlobals({
    window: { innerWidth: 320, innerHeight: 200, devicePixelRatio: 2 },
    document
  }, () => {
    const { GardenToy } = loadAppModule('games/garden');
    const toy = new GardenToy(visibleCanvas);
    toy.init();

    assert.equal(toy.animated, false);
    assert.equal(toy.layer.width, 640);
    assert.equal(toy.layer.height, 400);
    const sand = toy.layerCtx.operations.find((operation) =>
      operation.name === 'fillRect' && operation.args.join(',') === '0,0,320,200');
    assert.ok(sand, 'the layer receives a full-canvas sand fill');
    assert.equal(sand.fillStyle, '#b99a6b', 'warm sand starts opaque');

    const previousLayer = toy.layer;
    toy.layerCtx.fillStyle = '#123456';
    toy.layerCtx.fillRect(10, 10, 30, 30);
    toy.resize(480, 300);

    assert.notEqual(toy.layer, previousLayer, 'a new backing size gets a new layer');
    assert.equal(toy.layer.width, 960);
    assert.equal(toy.layer.height, 600);
    const blits = toy.layerCtx.operations.filter((operation) => operation.name === 'drawImage');
    assert.equal(blits.length, 1, 'existing pixels are copied instead of clearing and re-seeding');
    assert.deepEqual(blits[0].args, [previousLayer, 0, 0, 640, 400, 0, 0, 480, 300]);
    assert.equal(toy.layerCtx.operations.some((operation) => operation.name === 'fillRect'), false);

    const currentLayer = toy.layer;
    toy.ensureLayer();
    assert.equal(toy.layer, currentLayer, 'an unchanged layer size is preserved');

    toy.draw(visibleContext);
    assert.ok(visibleContext.operations.some((operation) => operation.name === 'clearRect'));
    assert.deepEqual(visibleContext.operations.find((operation) => operation.name === 'drawImage').args,
      [currentLayer, 0, 0, 960, 600, 0, 0, 480, 300]);
  });
});
