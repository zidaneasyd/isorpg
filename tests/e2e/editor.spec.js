import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

test('editor loads with canvas and toolbar', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Grid Isometrik 2:1/);
  await expect(page.locator('#scene')).toBeVisible();
  await expect(page.locator('#btnGrid')).toBeVisible();
  await expect(page.locator('#btnPoly')).toBeVisible();
});

test('nested local URLs still load the editor from root assets', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/workspace/editor/');
  await expect(page).toHaveTitle(/Grid Isometrik 2:1/);

  const gridButton = page.locator('#btnGrid');
  await expect(gridButton).toHaveAttribute('aria-pressed', 'true');
  await gridButton.click();
  await expect(gridButton).toHaveAttribute('aria-pressed', 'false');
  expect(pageErrors).toEqual([]);
});

test('grid visibility works from toolbar and keyboard', async ({ page }) => {
  await page.goto('/');
  const grid = page.locator('#btnGrid');
  await expect(grid).toHaveAttribute('aria-pressed', 'true');
  await grid.click();
  await expect(grid).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('g');
  await expect(grid).toHaveAttribute('aria-pressed', 'true');
});

test('polygon can be generated, clipped, and run in sandbox', async ({ page }) => {
  await page.goto('/');
  await page.locator('#btnPoly').click();
  await expect(page.locator('#btnClip')).not.toHaveClass(/hidden/);
  await expect(page.locator('#stats')).toContainText('poly');

  await page.locator('#btnClip').click();
  await expect(page.locator('#btnRun')).not.toHaveClass(/hidden/);

  await page.locator('#btnRun').click();
  await expect(page.locator('#btnSave')).not.toHaveClass(/hidden/);
  await expect(page.locator('#btnRun')).toHaveClass(/active/);
});

test('drag selection uses an isometric parallelogram and selects only polygon tiles', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 720 });
  await page.goto('/');
  await page.locator('#btnPoly').click();
  const select = page.locator('#btnSelect');
  await expect(select).toBeVisible();
  await expect(select).toHaveAttribute('aria-pressed', 'false');
  await select.click();
  await expect(select).toHaveAttribute('aria-pressed', 'true');

  const box = await page.locator('#scene').boundingBox();
  await page.mouse.move(box.x + 1, box.y + 1);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 1, box.y + box.height - 1, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('#stats')).toContainText(/terpilih [1-9]/);
  await expect(select).toHaveAttribute('aria-pressed', 'true');
});

test('middle-button drag pans and double middle click resets sandbox to origin at 100%', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 720 });
  await page.goto('/');
  await page.locator('#btnPoly').click();
  await page.locator('#btnClip').click();

  const canvas = page.locator('#scene');
  const box = await canvas.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(x + 90, y + 55, { steps: 4 });
  await page.mouse.up({ button: 'middle' });
  await expect(page.locator('#stats')).not.toContainText('asal 500,360');

  await page.locator('#btnRun').click();
  await page.mouse.click(x, y, { button: 'middle', clickCount: 2, delay: 80 });
  await expect(page.locator('#stats')).toContainText('asal 500,360');
  await expect(page.locator('#stats')).toContainText('zoom 100%');
});

test('drag selection is unavailable before polygon generation and in Run mode', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#btnSelect')).toHaveClass(/hidden/);
  await page.locator('#btnPoly').click();
  await page.locator('#btnClip').click();
  await page.locator('#btnRun').click();
  await expect(page.locator('#btnSelect')).toHaveClass(/hidden/);
});

test('release notes are bundled and open with Shift+V', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Shift+v');
  await expect(page.locator('#releaseModal')).toHaveClass(/open/);
  await expect(page.locator('#releaseList')).toContainText('0.0.14');
  await expect(page.locator('#releaseList')).toContainText('Resize seleksi tile dengan gizmo isometrik');
  await expect(page.locator('#releaseList').locator('.release-date').first()).toContainText(/\d{2}:\d{2}:\d{2}/);
  await expect(page.locator('#releaseList')).toContainText('Perbaikan routing server lokal');
});

test('theme control cycles to explicit light mode', async ({ page }) => {
  await page.goto('/');
  await page.locator('#btnTheme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('standalone file opens directly without a web server', async ({ page }) => {
  const fileUrl = pathToFileURL(resolve('dist/index.html')).href;
  await page.goto(fileUrl);
  await expect(page.locator('#scene')).toBeVisible();
  await page.keyboard.press('Shift+v');
  await expect(page.locator('#releaseList')).toContainText('0.0.9');
});
