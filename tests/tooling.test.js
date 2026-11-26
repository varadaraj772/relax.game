'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { MIME_TYPES, resolveRequestPath } = require('../scripts/serve');

test('static server resolves site files and provides correct MIME types', () => {
  const root = path.resolve(__dirname, '..');
  assert.equal(resolveRequestPath('/').target, root);
  assert.equal(resolveRequestPath('/css/style.css?v=1').target, path.join(root, 'css', 'style.css'));
  assert.equal(MIME_TYPES['.html'], 'text/html; charset=utf-8');
  assert.equal(MIME_TYPES['.js'], 'text/javascript; charset=utf-8');
  assert.equal(MIME_TYPES['.svg'], 'image/svg+xml');
});

test('static server rejects encoded traversal and backslash paths', () => {
  assert.equal(resolveRequestPath('/%2e%2e%2f%2e%2e%2fetc%2fpasswd').status, 403);
  assert.equal(resolveRequestPath('/css%5c..%5c..%5cetc%5cpasswd').status, 403);
  assert.equal(resolveRequestPath('/bad%00name.js').status, 403);
});
