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

test('drag selection selects only polygon tiles using isometric tile bounds', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 720 });
  await page.goto('/');
  await page.locator('#btnPoly').click();
  const select = page.locator('#btnSelect');
  await expect(select).toBeVisible();
  await expect(select).toHaveAttribute('aria-pressed', 'false');
  await select.click();
  await expect(select).toHaveAttribute('aria-pressed', 'true');

  const canvas = page.locator('#scene');
  await canvas.evaluate(el => {
    const rect = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, pointerId: 41, pointerType: 'mouse', button: 0,
      clientX: rect.left + 1, clientY: rect.top + 1
    }));
    el.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, pointerId: 41, pointerType: 'mouse',
      clientX: rect.right - 1, clientY: rect.bottom - 1
    }));
    el.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true, pointerId: 41, pointerType: 'mouse', button: 0,
      clientX: rect.right - 1, clientY: rect.bottom - 1
    }));
  });
  await expect(page.locator('#stats')).toContainText(/terpilih [1-9]/);
  await expect(select).toHaveAttribute('aria-pressed', 'true');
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
  await expect(page.locator('#releaseList')).toContainText('0.0.9');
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
