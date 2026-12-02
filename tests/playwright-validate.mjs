import { chromium } from 'playwright';

const BASE = 'http://0.0.0.0:4173';
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  let errors = [];

  try {
    // 1. Load the page
    console.log('Loading playground...');
    const consoleMessages = [];
    page.on('console', msg => consoleMessages.push(msg.type() + ': ' + msg.text().slice(0, 200)));
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 10000 });
    console.log('✓ Page loaded');

    // 2. Check editor is present
    const editor = await page.waitForSelector('.editor-surface', { timeout: 5000 }).catch(() => null);
    if (editor) {
      console.log('✓ Editor surface found');
    } else {
      errors.push('✗ Editor surface not found');
    }

    // 3. Check canvas/preview area
    const canvas = await page.waitForSelector('#canvas-placeholder', { timeout: 5000 }).catch(() => null);
    if (canvas) {
      console.log('✓ Canvas placeholder found');
    } else {
      errors.push('✗ Canvas placeholder not found');
    }

    // 4. Check compiler status
    const status = await page.locator('#compiler-status').textContent().catch(() => '');
    console.log(`  Compiler status: "${status.trim()}"`);
    if (status.includes('Loading') || status.includes('Ready')) {
      console.log('✓ Compiler status present');
    } else {
      errors.push('✗ Unexpected compiler status');
    }

    // 5. Wait for toolchain to load
    await page.waitForTimeout(10000);
    const statusAfter = await page.locator('#compiler-status').textContent().catch(() => '');
    console.log(`  Compiler after wait: "${statusAfter.trim()}"`);

    if (statusAfter.includes('Ready') || statusAfter.includes('ready')) {
      console.log('✓ Toolchain loaded successfully');
    } else if (statusAfter.includes('Loading')) {
      errors.push('⚠ Toolchain still loading after 3s');
    } else {
      errors.push(`✗ Unexpected status: ${statusAfter.trim()}`);
    }

    // 6. Check console for errors
    const consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    // 7. Check for CodeMirror
    const codeMirror = await page.locator('.cm-content').first().isVisible().catch(() => false);
    if (codeMirror) {
      console.log('✓ CodeMirror editor is active');
    } else {
      errors.push('✗ CodeMirror editor not found');
    }

    // 8. Console output
    console.log('\nConsole messages:');
    consoleMessages.forEach(m => console.log(`  ${m}`));

    // 9. Screenshot for debugging
    await page.screenshot({ path: '/tmp/playground-validation.png' });
    console.log('Screenshot saved to /tmp/playground-validation.png');

  } catch (err) {
    console.error(`Error: ${err.message}`);
    errors.push(`Fatal: ${err.message}`);
  } finally {
    await browser.close();
  }

  console.log('\n=== Results ===');
  if (errors.length === 0) {
    console.log('All checks passed! ✓');
    process.exit(0);
  } else {
    console.log('Issues found:');
    errors.forEach(e => console.log(`  ${e}`));
    process.exit(1);
  }
})();
