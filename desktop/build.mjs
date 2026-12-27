// Baut dist/Cybervania.exe: eine einzelne portable Datei für Windows x64. Läuft unter Windows, macOS und Linux.
import { cp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { build, Platform, Arch } from 'electron-builder';

const here = fileURLToPath(new URL('.', import.meta.url)), root = join(here, '..'), app = join(here, 'dist', 'app');
const pkg = JSON.parse(await readFile(join(here, 'package.json'), 'utf8'));
await rm(app, { recursive: true, force: true });
await mkdir(join(app, 'desktop'), { recursive: true });
for (const f of ['index.html', 'css', 'src']) await cp(join(root, f), join(app, f), { recursive: true });
for (const f of ['main.cjs', 'preload.cjs']) await cp(join(here, f), join(app, 'desktop', f));
const { name, productName, version, description, main } = pkg;
await writeFile(join(app, 'package.json'), JSON.stringify({ name, productName, version, description, main, author: 'Cybervania' }, null, 2));

const files = await build({
  projectDir: here, publish: 'never', targets: Platform.WINDOWS.createTarget(['portable'], Arch.x64),
  config: {
    appId: 'de.cybervania.game', productName, electronVersion: pkg.devDependencies.electron.replace(/^\D*/, ''), npmRebuild: false,
    directories: { app: 'dist/app', output: 'dist', buildResources: 'dist' }, electronLanguages: ['de', 'en-US'], compression: 'normal',
    win: { icon: join(here, 'icon.ico') }, portable: { artifactName: 'Cybervania.exe', unpackDirName: `Cybervania-${version}` },
  },
});
console.log('Fertig:', files.join(', '));
