'use strict';

class FakeEventTarget {
  constructor() {
    this.listeners = new Map();
  }

  addEventListener(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(handler);
  }

  removeEventListener(type, handler) {
    this.listeners.get(type)?.delete(handler);
  }

  dispatchEvent(event) {
    for (const handler of [...(this.listeners.get(event.type) || [])]) handler(event);
    return true;
  }

  listenerCount(type) {
    return this.listeners.get(type)?.size || 0;
  }

  totalListenerCount() {
    let count = 0;
    for (const handlers of this.listeners.values()) count += handlers.size;
    return count;
  }
}

class FakeCustomEvent {
  constructor(type, options = {}) {
    this.type = type;
    this.detail = options.detail;
  }
}

function withGlobals(values, callback) {
  const previous = new Map();
  for (const [name, value] of Object.entries(values)) {
    previous.set(name, Object.getOwnPropertyDescriptor(global, name));
    global[name] = value;
  }
  try {
    return callback();
  } finally {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  }
}

function loadAppModule(relativePath) {
  const { BaseToy } = require('../../public/scripts/core/engine');
  global.BaseToy = BaseToy;
  const filename = require.resolve(`../../public/scripts/${relativePath}`);
  delete require.cache[filename];
  return require(filename);
}

function createCanvas(width = 320, height = 200, context = {}) {
  const canvas = new FakeEventTarget();
  canvas.width = 0;
  canvas.height = 0;
  canvas.getBoundingClientRect = () => ({ width, height, top: 0, left: 0, right: width, bottom: height });
  canvas.getContext = () => context;
  canvas.focus = () => { canvas.focused = true; };
  canvas.setPointerCapture = () => {};
  return canvas;
}

function createRecordingContext() {
  const operations = [];
  const record = (name, args = []) => operations.push({ name, args });
  return {
    operations,
    setTransform: (...args) => record('setTransform', args),
    save: () => record('save'),
    restore: () => record('restore'),
    fillRect(...args) {
      operations.push({ name: 'fillRect', args, fillStyle: this.fillStyle });
    },
    clearRect: (...args) => record('clearRect', args),
    drawImage: (...args) => record('drawImage', args),
    beginPath: () => record('beginPath'),
    moveTo: (...args) => record('moveTo', args),
    lineTo: (...args) => record('lineTo', args),
    bezierCurveTo: (...args) => record('bezierCurveTo', args),
    quadraticCurveTo: (...args) => record('quadraticCurveTo', args),
    arc: (...args) => record('arc', args),
    ellipse: (...args) => record('ellipse', args),
    closePath: () => record('closePath'),
    fill: () => record('fill'),
    stroke: () => record('stroke'),
    translate: (...args) => record('translate', args),
    scale: (...args) => record('scale', args),
    rotate: (...args) => record('rotate', args),
    createLinearGradient(...args) {
      return { args, addColorStop: (...stop) => record('addColorStop', stop) };
    },
    createRadialGradient(...args) {
      return { args, addColorStop: (...stop) => record('addColorStop', stop) };
    },
    createImageData() {
      throw new Error('Garden rendering must not read pixels with createImageData');
    },
    putImageData() {
      throw new Error('Garden rendering must not write pixels with putImageData');
    }
  };
}

function installFakeRaf() {
  let nextId = 1;
  const callbacks = new Map();
  const cancelled = [];
  const requestAnimationFrame = (callback) => {
    const id = nextId++;
    callbacks.set(id, callback);
    return id;
  };
  const cancelAnimationFrame = (id) => {
    cancelled.push(id);
    callbacks.delete(id);
  };
  return {
    requestAnimationFrame,
    cancelAnimationFrame,
    cancelled,
    get pending() {
      return callbacks.size;
    },
    flush(timestamp) {
      const frame = [...callbacks.values()];
      callbacks.clear();
      for (const callback of frame) callback(timestamp);
      return frame.length;
    }
  };
}

module.exports = {
  FakeCustomEvent,
  FakeEventTarget,
  createCanvas,
  createRecordingContext,
  installFakeRaf,
  loadAppModule,
  withGlobals
};
