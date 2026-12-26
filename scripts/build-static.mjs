import { cp, mkdir, readFile, readdir, rm, stat, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(scriptPath), '..');
const publicDir = path.join(rootDir, 'public');
const threeDir = path.join(rootDir, 'node_modules', 'three');

function replaceRequired(html, from, to) {
  if (!html.includes(from)) {
    throw new Error(`Reference HTML introuvable : ${from}`);
  }
  return html.replace(from, to);
}

async function measureDirectory(directory) {
  let fileCount = 0;
  let bytes = 0;
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await measureDirectory(entryPath);
      fileCount += nested.fileCount;
      bytes += nested.bytes;
    } else {
      fileCount += 1;
      bytes += (await stat(entryPath)).size;
    }
  }
  return { fileCount, bytes };
}

export async function buildStatic(outputDirectory = path.join(rootDir, 'dist')) {
  const outputDir = path.resolve(outputDirectory);
  if ([rootDir, publicDir, path.parse(outputDir).root].includes(outputDir)) {
    throw new Error('Le dossier de build statique est invalide.');
  }
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });
  await cp(publicDir, outputDir, { recursive: true });

  const vendorDir = path.join(outputDir, 'vendor', 'three');
  await mkdir(vendorDir, { recursive: true });
  await copyFile(path.join(threeDir, 'build', 'three.module.min.js'), path.join(vendorDir, 'three.module.min.js'));
  await copyFile(path.join(threeDir, 'LICENSE'), path.join(vendorDir, 'LICENSE'));

  const indexPath = path.join(outputDir, 'index.html');
  let html = await readFile(indexPath, 'utf8');
  html = replaceRequired(html, 'href="/styles.css"', 'href="./styles.css"');
  html = replaceRequired(html, '"three":"/vendor/three/three.module.js"', '"three":"./vendor/three/three.module.min.js"');
  html = replaceRequired(html, 'src="/src/main.js"', 'src="./src/main.js"');
  await writeFile(indexPath, html);
  await writeFile(path.join(outputDir, '.nojekyll'), '');

  const requiredFiles = [
    'index.html',
    'styles.css',
    'src/main.js',
    'src/game.js',
    'src/worldGeneration.js',
    'src/worldChunks.js',
    'src/tutorialMap.js',
    'src/world3d.js',
    'vendor/three/three.module.min.js',
    'vendor/three/LICENSE',
    '.nojekyll'
  ];
  await Promise.all(requiredFiles.map((file) => stat(path.join(outputDir, file))));
  if (/(?:src|href)="\//.test(html) || html.includes('"three":"/')) {
    throw new Error('Le build contient encore une URL absolue.');
  }

  const measurements = await measureDirectory(outputDir);
  return { outputDir, ...measurements };
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const result = await buildStatic();
  console.log(`Build statique prêt : ${result.outputDir} (${result.fileCount} fichiers, ${result.bytes} octets).`);
}
