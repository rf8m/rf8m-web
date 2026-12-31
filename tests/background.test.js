import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MOTION_PRESETS, IMAGE_PRESETS, VIDEO_PRESETS, ALL_PRESETS, getPresetById,
  validateExternalUrl, validateAssetFile, describeBytes, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES,
} from '../js/background.js';
import { DEFAULT_BACKGROUND, DEFAULT_SETTINGS, loadSettings } from '../js/storage.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(join(root, 'sw.js'), 'utf8');

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

test('预设目录完整且 ID 唯一', () => {
  assert.equal(MOTION_PRESETS.length, 5);
  assert.equal(IMAGE_PRESETS.length, 4);
  assert.equal(VIDEO_PRESETS.length, 4);
  assert.equal(new Set(ALL_PRESETS.map((p) => p.id)).size, ALL_PRESETS.length);
  assert.equal(getPresetById('orb-flow').label, '双环流光');
  assert.equal(getPresetById('not-exist'), null);
  for (const p of IMAGE_PRESETS) {
    assert.match(p.url, /^https:\/\/images\.unsplash\.com\//);
    assert.equal(p.license, 'Unsplash License');
  }
  for (const p of VIDEO_PRESETS) {
    assert.match(p.url, /^https:\/\/assets\.mixkit\.co\/videos\/.+\.mp4$/);
    assert.equal(p.license, 'Mixkit Free License');
  }
});

test('外部链接校验只放行 http/https', () => {
  assert.equal(validateExternalUrl('https://example.com/a.jpg').ok, true);
  assert.equal(validateExternalUrl('  http://example.com/a.mp4  ').ok, true);
  assert.equal(validateExternalUrl('javascript:alert(1)').ok, false);
  assert.equal(validateExternalUrl('data:text/html,<script>').ok, false);
  assert.equal(validateExternalUrl('not a url').ok, false);
  assert.equal(validateExternalUrl('').ok, false);
});

test('上传文件类型与体积限制', () => {
  assert.deepEqual(validateAssetFile({ name: 'a.jpg', type: 'image/jpeg', size: 1024 }),
    { ok: true, kind: 'image', mime: 'image/jpeg' });
  assert.deepEqual(validateAssetFile({ name: 'a.mp4', type: 'video/mp4', size: 1024 }),
    { ok: true, kind: 'video', mime: 'video/mp4' });
  assert.equal(validateAssetFile({ name: 'a.jpg', type: 'image/jpeg', size: MAX_IMAGE_BYTES + 1 }).ok, false);
  assert.equal(validateAssetFile({ name: 'a.mp4', type: 'video/mp4', size: MAX_VIDEO_BYTES + 1 }).ok, false);
  assert.equal(validateAssetFile({ name: 'a.svg', type: 'image/svg+xml', size: 10 }).ok, false);
  assert.equal(validateAssetFile({ name: 'a.pdf', type: 'application/pdf', size: 10 }).ok, false);
  assert.equal(validateAssetFile(null).ok, false);
  assert.equal(describeBytes(2 * 1024 * 1024), '2.0 MB');
});

test('旧版设置自动补齐背景默认字段', () => {
  store.clear();
  store.set('rf8m.settings.v1', JSON.stringify({ theme: 'dark' }));
  const s = loadSettings();
  assert.equal(s.theme, 'dark');
  assert.deepEqual(s.background, DEFAULT_BACKGROUND);
  assert.deepEqual(DEFAULT_SETTINGS.background, DEFAULT_BACKGROUND);
});

test('SW 仅缓存同源资源且包含 background.js', () => {
  assert.ok(sw.includes("'./js/background.js'"));
  assert.match(sw, /url\.origin !== self\.location\.origin/);
});
