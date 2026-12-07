'use strict';
// 把 preview/ 打包成可直接上传到任意静态托管的目录（相对路径、无构建依赖）。
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = path.join(root, 'preview');
const out = path.resolve(root, process.argv[2] || path.join('dist', 'web'));
const isDefault = out === path.join(root, 'dist', 'web');

if (!fs.existsSync(path.join(src, 'index.html'))) {
  console.error('缺少 preview/index.html，请先运行 node scripts/build.cjs');
  process.exit(1);
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const name of fs.readdirSync(src)) {
  if (name === 'assets') continue;
  fs.copyFileSync(path.join(src, name), path.join(out, name));
}
fs.cpSync(path.join(src, 'assets'), path.join(out, 'assets'), { recursive: true });

let bytes = 0;
const walk = dir => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else bytes += fs.statSync(full).size;
  }
};
walk(out);

const zip = path.join(root, 'dist', 'parallel-life-web.zip');
if (isDefault) {
  fs.rmSync(zip, { force: true });
  try {
    execFileSync('powershell.exe', ['-NoProfile', '-Command',
      `Compress-Archive -Path '${out}\\*' -DestinationPath '${zip}' -Force`], { stdio: 'ignore' });
  } catch (_) {
    console.warn('压缩包生成失败，dist/web 目录仍可直接上传');
  }
}

console.log(`web 目录: ${out} (${(bytes / 1024).toFixed(0)} KB)`);
if (isDefault && fs.existsSync(zip)) console.log(`压缩包:   ${zip} (${(fs.statSync(zip).size / 1024).toFixed(0)} KB)`);
