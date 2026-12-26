import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildStatic } from '../scripts/build-static.mjs';

async function collectJavaScriptFiles(directory) {
  const files = [];
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectJavaScriptFiles(entryPath));
    } else if (entry.name.endsWith('.js')) {
      files.push(entryPath);
    }
  }
  return files;
}

test('le build statique est autonome et compatible avec le chemin GitHub Pages', async (t) => {
  const outputDir = await mkdtemp(path.join(tmpdir(), 'brumeval-pages-'));
  t.after(() => rm(outputDir, { recursive: true, force: true }));
  const result = await buildStatic(outputDir);
  assert.equal(result.outputDir, outputDir);
  assert.ok(result.fileCount >= 14);
  assert.ok(result.bytes > 500000);

  const html = await readFile(path.join(outputDir, 'index.html'), 'utf8');
  assert.match(html, /href="\.\/styles\.css"/);
  assert.match(html, /src="\.\/src\/main\.js"/);
  assert.doesNotMatch(html, /(?:src|href)="\//);
  const importMapMatch = html.match(/<script type="importmap">(.*?)<\/script>/s);
  assert.ok(importMapMatch);
  const importMap = JSON.parse(importMapMatch[1]);
  assert.equal(importMap.imports.three, './vendor/three/three.module.min.js');
  const pagesBase = 'https://mangoose-chelnar.github.io/Everquest/';
  assert.equal(new URL('./src/main.js', pagesBase).pathname, '/Everquest/src/main.js');
  assert.equal(new URL(importMap.imports.three, pagesBase).pathname, '/Everquest/vendor/three/three.module.min.js');
  assert.equal((await stat(path.join(outputDir, '.nojekyll'))).isFile(), true);
  assert.equal((await stat(path.join(outputDir, 'vendor', 'three', 'LICENSE'))).isFile(), true);
  const css = await readFile(path.join(outputDir, 'styles.css'), 'utf8');
  assert.match(css, /#world-canvas\s*\{[^}]*aspect-ratio:\s*auto;/s);
  assert.match(css, /\.world-3d-canvas\s*\{[^}]*touch-action:\s*none;/s);

  const javascriptFiles = await collectJavaScriptFiles(path.join(outputDir, 'src'));
  assert.ok(javascriptFiles.length >= 9);
  for (const file of javascriptFiles) {
    const source = await readFile(file, 'utf8');
    for (const match of source.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
      const importedPath = path.resolve(path.dirname(file), match[1]);
      assert.equal((await stat(importedPath)).isFile(), true, `${file} -> ${match[1]}`);
    }
  }

  const three = await import(pathToFileURL(path.join(outputDir, 'vendor', 'three', 'three.module.min.js')).href);
  assert.equal(three.REVISION, '170');
  const { createGame, travelTo } = await import(pathToFileURL(path.join(outputDir, 'src', 'game.js')).href);
  const { getWorldMap } = await import(pathToFileURL(path.join(outputDir, 'src', 'worldGeneration.js')).href);
  let state = createGame('Pages', 'ranger');
  const tutorial = getWorldMap(state, 'village');
  assert.equal(tutorial.layout, 'tutorial-1km2');
  assert.equal(tutorial.cols, 250);
  assert.equal(tutorial.rows, 250);
  assert.equal(tutorial.worldUnits, 1000);
  assert.equal(tutorial.structures.length, 3);
  assert.equal(tutorial.seed, state.world.tutorialSeed);
  assert.equal(tutorial.objects.some((object) => object.kind === 'door'), false);
  state = travelTo(state, 'forest');
  assert.equal(state.player.position, 'forest');
  assert.equal('caveSeed' in state.world, false);
  assert.throws(() => travelTo(state, 'cave'), /destination/);
  assert.deepEqual(getWorldMap(state, 'village'), tutorial);
});
