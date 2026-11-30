// Renders the Turnstile widget on /gate and posts its token as soon as the
// visitor passes. Loaded as a same-origin module so the CSP needs no inline
// script; only Turnstile's own api.js comes from challenges.cloudflare.com.

const API = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=lensTurnstileReady';

interface Turnstile {
	render(container: Element, options: Record<string, unknown>): string | undefined;
}

declare global {
	interface Window {
		turnstile?: Turnstile;
		lensTurnstileReady?: () => void;
	}
}

export function initGate() {
	const form = document.querySelector<HTMLFormElement>('[data-gate]');
	const widget = form?.querySelector('[data-widget]');
	const token = form?.querySelector<HTMLInputElement>('[data-token]');
	const status = form?.querySelector<HTMLElement>('[data-status]');
	if (!form || !widget || !token || !status) return;

	const say = (text: string) => (status.textContent = text);

	window.lensTurnstileReady = () => {
		window.turnstile?.render(widget, {
			sitekey: form.dataset.sitekey,
			action: 'gate',
			theme: 'dark',
			'response-field': false,
			callback: (value: string) => {
				token.value = value;
				say('Opening the rolls…');
				form.submit();
			},
			'expired-callback': () => say('The check expired. It will run again.'),
			'error-callback': () => {
				say('The check couldn’t load. Reload the page to try again.');
				return true;
			},
		});
	};

	const script = document.createElement('script');
	script.src = API;
	script.async = true;
	script.onerror = () => say('The check couldn’t load. Reload the page to try again.');
	document.head.appendChild(script);
}
