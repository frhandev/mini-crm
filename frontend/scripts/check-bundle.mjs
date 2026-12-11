import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const BUDGET_BYTES = 500_000;
export const BASELINE_BYTES = 602_580;
export const ROUTE_MODULES = [
  'src/features/dashboard/DashboardPage.tsx',
  'src/features/customers/CustomersPage.tsx',
  'src/features/customers/CustomerDetailsPage.tsx',
  'src/features/customers/CustomerFormPage.tsx',
  'src/features/quotations/QuotationsPage.tsx',
  'src/features/quotations/QuotationDetailsPage.tsx',
  'src/features/quotations/QuotationBuilderPage.tsx',
  'src/features/users/UsersPage.tsx',
  'src/features/profile/ProfilePage.tsx',
  'src/features/settings/SettingsPage.tsx',
  'src/features/activity/ActivityPage.tsx',
];

// Vite manifest imports are keys, not file names. Walk the static graph separately.
export function analyzeBundle(manifest, assets) {
  const entries = Object.keys(manifest).filter((key) => manifest[key].isEntry);
  if (entries.length !== 1 || entries[0] !== 'index.html') {
    throw new Error('Expected one index.html entry in the Vite manifest.');
  }

  function collect(keys, includeDynamic) {
    const visited = new Set();
    const files = new Set();
    const pending = [...keys];
    while (pending.length) {
      const key = pending.pop();
      if (visited.has(key)) continue;
      visited.add(key);
      const chunk = manifest[key];
      if (!chunk) throw new Error(`Missing manifest key: ${key}`);
      if (!assets.has(chunk.file)) throw new Error(`Missing JavaScript asset: ${chunk.file}`);
      files.add(chunk.file);
      pending.push(...(chunk.imports ?? []));
      if (includeDynamic) pending.push(...(chunk.dynamicImports ?? []));
    }
    return { visited, files };
  }

  const initial = collect(entries, false);
  const reachable = collect(entries, true);
  const sum = (files, field) =>
    [...files].reduce((total, file) => total + assets.get(file)[field], 0);
  const initialBytes = sum(initial.files, 'bytes');
  const initialGzipBytes = sum(initial.files, 'gzipBytes');
  const totalBytes = sum(assets.keys(), 'bytes');
  const largest = [...assets.entries()].sort((a, b) => b[1].bytes - a[1].bytes)[0];
  const violations = [];

  if (initialBytes > BUDGET_BYTES) {
    violations.push(`Initial JavaScript exceeds ${BUDGET_BYTES} bytes.`);
  }
  for (const [file, size] of assets) {
    if (size.bytes > BUDGET_BYTES)
      violations.push(`Oversized chunk: ${file} (${size.bytes} bytes).`);
  }

  const deferred = ROUTE_MODULES.filter((key) => {
    const chunk = manifest[key];
    return (
      chunk?.isDynamicEntry === true && reachable.visited.has(key) && !initial.files.has(chunk.file)
    );
  });
  for (const route of ROUTE_MODULES) {
    if (!deferred.includes(route)) violations.push(`Route is not deferred: ${route}`);
  }

  return {
    initialBytes,
    initialGzipBytes,
    totalBytes,
    largest: { file: largest[0], bytes: largest[1].bytes },
    initialFiles: [...initial.files].sort(),
    deferred,
    violations,
    improvementPercent: ((BASELINE_BYTES - initialBytes) / BASELINE_BYTES) * 100,
  };
}

export function readBundle(dist) {
  const manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'));
  const assets = new Map();
  function walk(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && /\.(?:m?js|cjs)$/.test(entry.name)) {
        const data = readFileSync(path);
        assets.set(relative(dist, path).split(sep).join('/'), {
          bytes: data.length,
          gzipBytes: gzipSync(data).length,
        });
      }
    }
  }
  walk(dist);
  return analyzeBundle(manifest, assets);
}

function main() {
  try {
    const report = readBundle(resolve(process.argv[2] ?? 'dist'));
    const kb = (bytes) => `${(bytes / 1000).toFixed(2)} kB`;
    console.log(`Initial JavaScript: ${kb(report.initialBytes)}`);
    console.log(`Initial JavaScript (gzip): ${kb(report.initialGzipBytes)}`);
    console.log(`Total emitted JavaScript: ${kb(report.totalBytes)}`);
    console.log(`Largest chunk: ${report.largest.file} — ${kb(report.largest.bytes)}`);
    console.log(`Initial reduction vs Task 29: ${report.improvementPercent.toFixed(2)}%`);
    console.log(`Deferred route modules: ${report.deferred.length}/${ROUTE_MODULES.length}`);
    if (report.violations.length) {
      for (const violation of report.violations) console.error(violation);
      process.exitCode = 1;
    } else {
      console.log('Bundle budget: PASS');
    }
  } catch (error) {
    console.error('Bundle verification failed:', error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
