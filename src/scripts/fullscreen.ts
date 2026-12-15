// Full screen for the photo viewer: the stage alone, edge to edge. Arrow keys,
// the side zones and swipes keep moving through the roll, and Esc, F or the
// button leave. Browsers with the Fullscreen API take the whole screen; iPhone
// Safari has none for pages, so there the stage covers the window instead.
//
// The state lives on <html> (data-fullscreen), not on the viewer, because
// moving between photos swaps the viewer out (viewer.ts) and full screen has
// to stay on across those swaps.

const root = document.documentElement;
/** In full screen the photo can fill the screen's width. */
const FULLSCREEN_SIZES = '100vw';
/** A still mouse hides the controls and the cursor after this long. */
const IDLE_MS = 2500;
/** Esc that ends the browser's full screen can still reach the page; it shouldn't close the viewer too. */
const ESC_GRACE_MS = 400;
const CHANGE = 'lens:fullscreen';

let exitedAt = -Infinity;

export function isFullscreen(): boolean {
	return root.hasAttribute('data-fullscreen');
}

/** True for a moment after full screen ends. */
export function justExited(): boolean {
	return performance.now() - exitedAt < ESC_GRACE_MS;
}

export async function enterFullscreen(): Promise<void> {
	if (isFullscreen()) return;
	root.dataset.fullscreen = 'window';
	fitStage(document);
	changed();
	if (!document.fullscreenEnabled || !root.requestFullscreen) return;
	try {
		await root.requestFullscreen({ navigationUI: 'hide' });
		if (isFullscreen()) root.dataset.fullscreen = 'screen';
	} catch {
		// Refused (no user gesture, a policy): the window-sized stage stays.
	}
}

export async function exitFullscreen(): Promise<void> {
	if (!isFullscreen()) return;
	delete root.dataset.fullscreen;
	exitedAt = performance.now();
	changed();
	if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
}

export function toggleFullscreen(): Promise<void> {
	return isFullscreen() ? exitFullscreen() : enterFullscreen();
}

/**
 * Sizes the stage's photos for full screen, the neighbours waiting in their
 * templates included, so the browser picks renditions as wide as the screen.
 * `scope` is this document or a viewer about to be swapped in.
 */
export function fitStage(scope: Document | Element): void {
	if (!isFullscreen()) return;
	const stage = scope.querySelector('[data-stage]');
	if (!stage) return;
	const templates = [...stage.querySelectorAll('template')].map((t) => t.content);
	for (const part of [stage, ...templates]) {
		for (const el of part.querySelectorAll<HTMLImageElement | HTMLSourceElement>('img.photo, source')) {
			// A zoomed photo already shows its largest file (stage-gestures.ts).
			if (!el.hasAttribute('data-largest')) el.sizes = FULLSCREEN_SIZES;
		}
	}
}

/** Wires one viewer's button and idle controls; `onChange` runs whenever full screen turns on or off. */
export function initFullscreen(stage: HTMLElement, onChange: () => void, signal: AbortSignal): void {
	const button = stage.querySelector<HTMLButtonElement>('[data-fullscreen-toggle]');
	const sync = () => {
		const on = isFullscreen();
		button?.setAttribute('aria-pressed', String(on));
		button?.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
		if (!on) stage.classList.remove('is-idle');
	};
	sync();
	button?.addEventListener('click', () => void toggleFullscreen(), { signal });
	document.addEventListener(
		CHANGE,
		() => {
			sync();
			onChange();
		},
		{ signal },
	);

	let idle: number | undefined;
	stage.addEventListener(
		'pointermove',
		(e) => {
			if (e.pointerType !== 'mouse') return;
			stage.classList.remove('is-idle');
			window.clearTimeout(idle);
			idle = window.setTimeout(() => stage.classList.toggle('is-idle', isFullscreen()), IDLE_MS);
		},
		{ signal },
	);
	signal.addEventListener('abort', () => window.clearTimeout(idle));
}

function changed() {
	document.dispatchEvent(new Event(CHANGE));
}

// The browser left full screen on its own (Esc, a system gesture, its own UI).
document.addEventListener('fullscreenchange', () => {
	if (document.fullscreenElement || root.dataset.fullscreen !== 'screen') return;
	delete root.dataset.fullscreen;
	exitedAt = performance.now();
	changed();
});

// Leaving the page ends full screen, so a page restored from history opens normally.
window.addEventListener('pagehide', () => {
	if (isFullscreen()) delete root.dataset.fullscreen;
});
