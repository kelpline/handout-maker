// The browser the drawing scripts use. They need Playwright, which the plugin itself does not:
// npm install --no-save playwright && npx playwright install chromium. Or name a copy you have: PLAYWRIGHT=/path/to/playwright/index.mjs
export const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
