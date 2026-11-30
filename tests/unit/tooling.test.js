'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { MIME_TYPES, resolveRequestPath } = require('../../tools/serve');

test('static server resolves the public site and provides correct MIME types', () => {
  const root = path.resolve(__dirname, '../../public');
  assert.equal(resolveRequestPath('/').target, root);
  assert.equal(resolveRequestPath('/games/water.html?v=1').target, path.join(root, 'games', 'water.html'));
  assert.equal(resolveRequestPath('/styles/base.css').target, path.join(root, 'styles', 'base.css'));
  assert.equal(MIME_TYPES['.html'], 'text/html; charset=utf-8');
  assert.equal(MIME_TYPES['.js'], 'text/javascript; charset=utf-8');
  assert.equal(MIME_TYPES['.svg'], 'image/svg+xml');
});

test('static server rejects encoded traversal and backslash paths', () => {
  assert.equal(resolveRequestPath('/%2e%2e%2f%2e%2e%2fetc%2fpasswd').status, 403);
  assert.equal(resolveRequestPath('/games%5c..%5c..%5cetc%5cpasswd').status, 403);
  assert.equal(resolveRequestPath('/bad%00name.js').status, 403);
});
