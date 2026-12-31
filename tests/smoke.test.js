import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const app = readFileSync(join(root, 'js/app.js'), 'utf8');
const sw = readFileSync(join(root, 'sw.js'), 'utf8');

test('所有 JS 引用的 DOM ID 均存在于 index.html', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const refs = new Set();
  for (const name of readdirSync(join(root, 'js'))) {
    if (!name.endsWith('.js')) continue;
    const src = readFileSync(join(root, 'js', name), 'utf8');
    for (const m of src.matchAll(/\$\('([^']+)'\)/g)) refs.add(m[1]);
    for (const m of src.matchAll(/getElementById\('([^']+)'\)/g)) refs.add(m[1]);
  }
  const missing = [...refs].filter((id) => !ids.has(id));
  assert.deepEqual(missing, [], `缺失的 DOM ID: ${missing.join(', ')}`);
});

test('HTML 引用的本地资源均存在', () => {
  const links = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((p) => !p.startsWith('http') && !p.startsWith('#') && !p.startsWith('data:'));
  for (const p of links) {
    assert.ok(existsSync(join(root, p)), `资源不存在: ${p}`);
  }
});

test('manifest 合法且 SW 缓存清单完整', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.short_name, 'rf8m');
  assert.ok(manifest.icons.length > 0);
  const assets = [...sw.matchAll(/'(\.\/[^']+)'/g)].map((m) => m[1]);
  for (const p of assets) {
    assert.ok(existsSync(join(root, p)), `SW 缓存目标不存在: ${p}`);
  }
  assert.ok(assets.includes('./js/app.js'));
  assert.ok(assets.includes('./css/styles.css'));
});

test('无外部运行时依赖或分析脚本', () => {
  assert.ok(!/<script[^>]+src="https?:/i.test(html), '不应引入外部脚本');
  assert.ok(!/fonts\.googleapis|googletagmanager|umami|plausible/i.test(html), '不应引入外链字体或统计 SDK');
});

test('恢复模式隐藏底层节律台，避免半透明沉浸层透出叠影', () => {
  const css = readFileSync(join(root, 'css/styles.css'), 'utf8');
  assert.match(
    css,
    /body\[data-mode='recovery'\]\s+\.topbar,\s*\n\s*body\[data-mode='recovery'\]\s+\.main\s*\{[^}]*opacity:\s*0/,
  );
});
