import { chromium, type Browser } from 'playwright';

let browser: Promise<Browser> | undefined;

/** One shared headless Chromium, launched on first use and relaunched if it dies. */
export function getBrowser(): Promise<Browser> {
	if (!browser) {
		browser = chromium.launch({ headless: true }).then((b) => {
			b.on('disconnected', () => (browser = undefined));
			return b;
		});
		browser.catch(() => (browser = undefined));
	}
	return browser;
}

export async function closeBrowser() {
	const b = browser;
	browser = undefined;
	if (b) await (await b).close().catch(() => {});
}
