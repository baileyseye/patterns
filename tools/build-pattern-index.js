#!/usr/bin/env node
/* Собирает src/main/resources/static/pattern-index.js из patterns/*.js.
   Запуск из корня репозитория: node tools/build-pattern-index.js */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const staticDir = path.join(root, 'src', 'main', 'resources', 'static');
const patternsDir = path.join(staticDir, 'patterns');
const skipDirs = new Set(['src', 'build', 'docs', 'gradle', 'target', '.git', '.github', '.gradle', '.idea', 'tools']);
const categories = new Set(['gof', 'architecture', 'reliability']);

function countJava(dir) {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) n += countJava(p);
    else if (e.name.endsWith('.java')) n++;
  }
  return n;
}

const index = [];
for (const f of fs.readdirSync(patternsDir).filter(x => x.endsWith('.js')).sort()) {
  const id = f.slice(0, -3);
  const text = fs.readFileSync(path.join(patternsDir, f), 'utf8');
  const title = (text.match(/title:\s*'((?:\\.|[^'])*)'/) || [])[1].replace(/\\'/g, "'");
  const subtitle = (text.match(/subtitle:\s*'((?:\\.|[^'])*)'/) || [])[1].replace(/\\'/g, "'");
  const category = (text.match(/category:\s*'([^']+)'/) || [])[1];
  if (!categories.has(category)) throw new Error('Unknown category in ' + f + ': ' + category);
  const jcRaw = (text.match(/javaClasses:\s*\[([^\]]*)\]/) || [])[1] || '';
  const javaClasses = [...jcRaw.matchAll(/'([^']+)'/g)].map(x => x[1]);
  const em = text.match(/essence:\s*([\s\S]*?),\r?\n\s*diagram:/);
  let essencePlain = '';
  if (em) {
    essencePlain = [...em[1].matchAll(/'((?:\\.|[^'\\])*)'/g)].map(x => x[1].replace(/\\'/g, "'")).join('')
      .replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const codeFiles = [...text.matchAll(/file:\s*'([^']+)'/g)].map(x => x[1]);
  const javaFiles = (() => {
    let n = 0;
    for (const dir of fs.readdirSync(root)) {
      if (skipDirs.has(dir) || dir.startsWith('.')) continue;
      const full = path.join(root, dir);
      if (fs.statSync(full).isDirectory()) {
        // считаем только папки примеров: внутри должна быть src/main/java
        if (fs.existsSync(path.join(full, 'src', 'main', 'java'))) n += countJava(full);
      }
    }
    return n;
  })();
  const searchText = [title, subtitle, id, category, javaClasses.join(' '), essencePlain, codeFiles.join(' ')].join(' ').toLowerCase();
  index.push({ id, title, subtitle, category, javaClasses, searchText });
  index._javaFiles = javaFiles;
}
const javaFilesTotal = index._javaFiles || 0;
delete index._javaFiles;
const out = '/* Автогенерируемый индекс для главной страницы и поиска.\n' +
  '   Источник: src/main/resources/static/patterns/*.js. Пересборка: node tools/build-pattern-index.js */\n' +
  'window.PATTERN_META = ' + JSON.stringify({ javaFiles: javaFilesTotal }) + ';\n' +
  'window.PATTERN_INDEX = ' + JSON.stringify(index, null, 2) + ';\n';
fs.writeFileSync(path.join(staticDir, 'pattern-index.js'), out, 'utf8');
console.log('pattern-index.js:', index.length, 'entries,', javaFilesTotal, 'java files');
