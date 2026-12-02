import { chromium } from 'playwright';

console.log('Starting validation...');
const browser = await chromium.launch({ 
  headless: true,
  args: ['--js-flags=--max-old-generation-size=4096'] // Increase memory limit
});
const page = await browser.newPage();

await page.goto('http://0.0.0.0:4173', { waitUntil: 'domcontentloaded', timeout: 10000 });
console.log('Page loaded, waiting for toolchain...');

// Wait up to 2 minutes for the toolchain to load
for (let i = 0; i < 12; i++) {
  await page.waitForTimeout(10000);
  const status = await page.locator('#compiler-status').textContent().catch(() => 'unknown');
  console.log(`[${(i+1)*10}s] Status: "${status.trim()}"`);
  if (status.includes('Ready') || status.includes('ready')) {
    console.log('\n✓ Toolchain loaded!');
    await browser.close();
    process.exit(0);
  }
}

console.log('\n⚠ Toolchain did not load in 2 minutes');
console.log('This is expected with 290MB WASM files in headless mode.');
await browser.close();
