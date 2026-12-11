import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import {
  analyzeBundle,
  readBundle,
  ROUTE_MODULES,
  BUDGET_BYTES,
  BASELINE_BYTES,
} from '../scripts/check-bundle.mjs';

function setup() {
  const manifest = {
    'index.html': {
      file: 'assets/index.js',
      isEntry: true,
      imports: ['_shared.js', '_duplicate.js'],
      dynamicImports: [...ROUTE_MODULES],
    },
    '_shared.js': { file: 'assets/shared.js', imports: ['_duplicate.js'] },
    '_duplicate.js': { file: 'assets/shared.js' },
  };
  const assets = new Map([
    ['assets/index.js', { bytes: 200_000, gzipBytes: 70_000 }],
    ['assets/shared.js', { bytes: 100_000, gzipBytes: 30_000 }],
  ]);
  for (const [index, route] of ROUTE_MODULES.entries()) {
    const file = `assets/route-${index}.js`;
    manifest[route] = { file, isDynamicEntry: true, imports: ['_shared.js'] };
    assets.set(file, { bytes: 20_000, gzipBytes: 5_000 });
  }
  return { manifest, assets };
}

test('REL-01: static closure excludes deferred route files and deduplicates shared assets', () => {
  const { manifest, assets } = setup();
  const report = analyzeBundle(manifest, assets);
  assert.equal(report.initialBytes, 300_000);
  assert.equal(report.initialGzipBytes, 100_000);
  assert.equal(report.totalBytes, 300_000 + ROUTE_MODULES.length * 20_000);
  assert.equal(report.deferred.length, ROUTE_MODULES.length);
  assert.deepEqual(report.violations, []);
  assert.equal(report.improvementPercent, ((BASELINE_BYTES - 300_000) / BASELINE_BYTES) * 100);
});

test('REL-02: the initial graph budget detects many individually small static chunks', () => {
  const { manifest, assets } = setup();
  assets.set('assets/index.js', { bytes: 400_001, gzipBytes: 100_000 });
  assert.match(analyzeBundle(manifest, assets).violations.join(' '), /Initial JavaScript exceeds/);
});

test('REL-03: an oversized lazy chunk fails even when initial JavaScript fits', () => {
  const { manifest, assets } = setup();
  assets.set('assets/route-0.js', { bytes: BUDGET_BYTES + 1, gzipBytes: 50_000 });
  assert.match(analyzeBundle(manifest, assets).violations.join(' '), /Oversized chunk/);
});

test('REL-04: exact budget boundary is accepted', () => {
  const { manifest, assets } = setup();
  assets.set('assets/index.js', { bytes: 400_000, gzipBytes: 100_000 });
  assets.set('assets/route-0.js', { bytes: BUDGET_BYTES, gzipBytes: 100_000 });
  assert.deepEqual(analyzeBundle(manifest, assets).violations, []);
});

test('REL-05: a dynamic route imported statically is not counted as deferred', () => {
  const { manifest, assets } = setup();
  manifest['index.html'].imports.push(ROUTE_MODULES[0]);
  const report = analyzeBundle(manifest, assets);
  assert.ok(!report.deferred.includes(ROUTE_MODULES[0]));
  assert.match(report.violations.join(' '), /Route is not deferred/);
});

test('REL-06: a route with a static file alias is also not deferred', () => {
  const { manifest, assets } = setup();
  manifest[ROUTE_MODULES[0]].file = 'assets/shared.js';
  assert.ok(!analyzeBundle(manifest, assets).deferred.includes(ROUTE_MODULES[0]));
});

test('REL-07: unreachable or non-dynamic route declarations fail the gate', () => {
  const { manifest, assets } = setup();
  manifest['index.html'].dynamicImports.shift();
  manifest[ROUTE_MODULES[1]].isDynamicEntry = false;
  assert.equal(analyzeBundle(manifest, assets).deferred.length, ROUTE_MODULES.length - 2);
});

test('REL-08: nested dynamic imports are reachable and cycles terminate', () => {
  const { manifest, assets } = setup();
  manifest['index.html'].dynamicImports.shift();
  manifest[ROUTE_MODULES[1]].dynamicImports = [ROUTE_MODULES[0]];
  manifest[ROUTE_MODULES[0]].dynamicImports = [ROUTE_MODULES[1]];
  manifest['_shared.js'].imports.push('_shared.js');
  assert.deepEqual(analyzeBundle(manifest, assets).violations, []);
});

test('REL-09: missing entry, graph node or output asset fails verification', () => {
  const { manifest, assets } = setup();
  assert.throws(() => analyzeBundle({}, assets), /index.html entry/);
  const missingNode = structuredClone(manifest);
  delete missingNode['_shared.js'];
  assert.throws(() => analyzeBundle(missingNode, assets), /Missing manifest key/);
  assets.delete('assets/index.js');
  assert.throws(() => analyzeBundle(manifest, assets), /Missing JavaScript asset/);
});

test('REL-10: even an unreachable emitted JavaScript file is subject to the chunk limit', () => {
  const { manifest, assets } = setup();
  assets.set('assets/unreachable.js', { bytes: BUDGET_BYTES + 1, gzipBytes: 100_000 });
  assert.match(analyzeBundle(manifest, assets).violations.join(' '), /unreachable.js/);
});

test('REL-11: actual file reading measures raw and gzip sizes and ignores non-JS assets', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mini-crm-bundle-'));
  try {
    const { manifest, assets } = setup();
    mkdirSync(join(dir, '.vite'));
    mkdirSync(join(dir, 'assets'));
    writeFileSync(join(dir, '.vite', 'manifest.json'), JSON.stringify(manifest));
    const data = Buffer.from('export const n = 1;');
    for (const file of assets.keys()) writeFileSync(join(dir, file), data);
    writeFileSync(join(dir, 'assets', 'large.css'), Buffer.alloc(BUDGET_BYTES + 1));
    const report = readBundle(dir);
    assert.equal(report.initialBytes, data.length * 2);
    assert.equal(report.initialGzipBytes, gzipSync(data).length * 2);
    assert.deepEqual(report.violations, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('REL-12: missing build output cannot be mistaken for a passing report', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mini-crm-no-build-'));
  try {
    assert.throws(() => readBundle(dir), /ENOENT/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
