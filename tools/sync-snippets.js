#!/usr/bin/env node
/* Синхронизирует code[] в patterns/<id>.js с реальными .java-файлами из папок примеров.
   Запуск из корня репозитория: node tools/sync-snippets.js */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const patternsDir = path.join(root, 'src', 'main', 'resources', 'static', 'patterns');
const folderMap = { 'exception-handler': 'exceptionhandler' };
const skipDirs = new Set(['src', 'build', 'docs', 'gradle', 'target', '.git', '.github', '.gradle', '.idea', 'tools']);

function findJava(dir, list) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, e.name);
    if (e.isDirectory()) findJava(fp, list);
    else if (e.name.endsWith('.java')) list.push({ file: e.name, full: fp });
  }
  return list;
}
const javaIndex = {};
for (const folder of fs.readdirSync(root)) {
  if (skipDirs.has(folder) || folder.startsWith('.')) continue;
  const full = path.join(root, folder);
  if (!fs.statSync(full).isDirectory()) continue;
  if (!fs.existsSync(path.join(full, 'src', 'main', 'java'))) continue;
  javaIndex[folder] = {};
  for (const f of findJava(full, [])) {
    (javaIndex[folder][f.file] = javaIndex[folder][f.file] || []).push(f);
  }
}
function escapeTemplate(s) {
  return s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
}
function readJava(full) {
  let t = fs.readFileSync(full, 'utf8');
  return t.replace(/\r\n/g, '\n').replace(/\s+$/, '') + '\n';
}
function getPkg(text) { return (text.match(/^package\s+([\w.]+);/m) || [])[1] || ''; }
function snippetText(file, pkg, src) {
  return "{ file: '" + file + "', pkg: '" + pkg + "', src:\n                    `" + escapeTemplate(src) + "` }";
}

let total = 0, changed = 0, errors = 0;
for (const file of fs.readdirSync(patternsDir).filter(f => f.endsWith('.js'))) {
  const id = file.slice(0, -3);
  const folder = folderMap[id] || id;
  const pf = path.join(patternsDir, file);
  const before = fs.readFileSync(pf, 'utf8');
  let text = before;

  if (id === 'facade' && !text.includes("file: 'SubsystemB.java'")) {
    const extra = [];
    for (const fn of ['SubsystemB.java', 'AsyncService.java', 'CustomAsyncConfig.java']) {
      const cands = (javaIndex[folder] && javaIndex[folder][fn]) || [];
      if (cands.length !== 1) { console.error('cannot find', folder, fn, cands.length); errors++; continue; }
      const src = readJava(cands[0].full);
      extra.push('            ' + snippetText(fn, getPkg(src), src));
    }
    const idx = text.lastIndexOf('        ]\n    });');
    if (idx < 0) { console.error('facade code array end not found'); errors++; }
    else text = text.slice(0, idx).replace(/\s+$/, '') + ',\n' + extra.join(',\n') + '\n' + text.slice(idx);
  }

  const re = /\{\s*file:\s*'([^']+)',\s*pkg:\s*'([^']+)',\s*src:\s*`([\s\S]*?)`\s*\}/g;
  text = text.replace(re, (match, name, pkg) => {
    total++;
    const cands = (javaIndex[folder] && javaIndex[folder][name]) || [];
    if (cands.length !== 1) {
      console.error('ERROR', id, name, 'candidates:', cands.length);
      errors++;
      return match;
    }
    const src = readJava(cands[0].full);
    return snippetText(name, getPkg(src), src);
  });
  if (text !== before) changed++;
  fs.writeFileSync(pf, text, 'utf8');
}
console.log('snippets:', total, 'files changed:', changed, 'errors:', errors);
if (errors) process.exit(1);
