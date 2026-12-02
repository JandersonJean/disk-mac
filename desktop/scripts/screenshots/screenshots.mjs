// Capture the current renderer with deterministic demo data. No system IPC is available.
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const desktop = join(here, '../..');
const output = join(desktop, '../assets/screenshots');
const fixture = await mkdtemp(join(tmpdir(), 'disk-mac-screenshots-'));
let browser;
try {
  await cp(join(desktop, 'dist/renderer'), fixture, { recursive: true });
  await build({ entryPoints: [join(here, 'demo.ts')], bundle: true, platform: 'browser',
    format: 'iife', outfile: join(fixture, 'demo.js') });
  for (const [html, script] of [['index.html', 'app.js'], ['monitor.html', 'monitor.js']]) {
    const file = join(fixture, html);
    await writeFile(file, (await readFile(file, 'utf8')).replace(
      '<script src="' + script + '">', '<script src="demo.js"></script><script src="' + script + '">'));
  }
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1,
    colorScheme: 'dark', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.setFixedTime(new Date('2026-12-02T10:24:00Z'));
  await page.goto(pathToFileURL(join(fixture, 'index.html')).href);
  await page.getByRole('tab', { name: 'Monitor do sistema', exact: true }).click();
  await page.getByText('Safari', { exact: true }).waitFor();
  await page.mouse.move(1279, 899);
  await page.screenshot({ path: join(fixture, 'disk-mac-monitor.jpg'), type: 'jpeg', quality: 90 });

  await page.getByRole('tab', { name: 'Analisar disco', exact: true }).click();
  await page.getByRole('button', { name: 'Downloads', exact: true }).click();
  await page.getByText('backup.zip', { exact: true }).first().waitFor();
  await page.screenshot({ path: join(fixture, 'disk-mac-analisar.jpg'), type: 'jpeg', quality: 90 });

  await page.getByRole('tab', { name: 'Backups', exact: true }).click();
  await page.getByRole('button', { name: 'Ver arquivos', exact: true }).first().waitFor();
  await page.screenshot({ path: join(fixture, 'disk-mac-backups.jpg'), type: 'jpeg', quality: 90 });

  await page.setViewportSize({ width: 400, height: 690 });
  await page.goto(pathToFileURL(join(fixture, 'monitor.html')).href);
  await page.getByRole('button', { name: 'Abrir monitor completo', exact: true }).waitFor();
  if (await page.locator('.system-errors').isVisible()) throw new Error('Empty warning must stay hidden.');
  await page.mouse.move(399, 689);
  await page.screenshot({ path: join(fixture, 'disk-mac-barra-de-menus.jpg'), type: 'jpeg', quality: 90 });
  if (errors.length) throw new Error(errors.join('\n'));

  await mkdir(output, { recursive: true });
  for (const name of ['monitor', 'analisar', 'backups', 'barra-de-menus']) {
    const filename = 'disk-mac-' + name + '.jpg';
    await cp(join(fixture, filename), join(output, filename));
    console.log('Saved', filename);
  }
} finally {
  await browser?.close();
  await rm(fixture, { recursive: true, force: true });
}
