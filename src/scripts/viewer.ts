// Photo viewer: ← / → move through the roll, F toggles full screen, Esc zooms
// back out, leaves full screen or returns to the page the viewer was opened
// from, and the film strip opens centred on the current frame. Swipes and
// pinch zoom live in stage-gestures.ts, full screen in fullscreen.ts.
//
// Moving between photos happens in place: the next photo's page is fetched
// ahead of time in the direction the visitor is moving, and swapped in only
// once its photo is decoded, so the screen never flashes an empty frame. Each
// photo still costs exactly one page request. The history entry is replaced,
// not added, so the browser's back button, like Esc, leaves the viewer in one
// step. Anything unexpected (an expired session, a rate limit) falls back to
// an ordinary page load.

import { exitFullscreen, fitStage, initFullscreen, isFullscreen, justExited, toggleFullscreen } from './fullscreen.ts';
import { isPreviousEntry, returnTo } from './return-to.ts';
import { initStageGestures } from './stage-gestures.ts';

type How = 'step' | 'swipe';
type Side = 'prev' | 'next';

/** How long to wait for the next photo to decode before swapping anyway. */
const DECODE_WAIT_MS = 2500;

let listeners: AbortController | undefined;
let ahead: { path: string; page: Promise<Document | undefined> } | undefined;
let heading: Side = 'next';
let moving = false;
/** Steps asked for while the last one was still swapping in; taken right after, in order. */
let queued: { side: Side; count: number } | undefined;

export function initViewer() {
	listeners?.abort();
	listeners = new AbortController();
	const { signal } = listeners;

	const viewer = document.querySelector<HTMLElement>('[data-viewer]');
	if (!viewer) return;
	const { prev, next } = viewer.dataset;
	const entry = returnTo();
	const go = (href: string | undefined, how: How = 'step') => {
		if (!href) return;
		const path = new URL(href, window.location.href).pathname;
		const side = path === prev ? 'prev' : path === next ? 'next' : undefined;
		if (moving) {
			if (side) queued = { side, count: queued?.side === side ? queued.count + 1 : 1 };
			return;
		}
		if (side) heading = side;
		void show(path, how);
	};
	const close = () => {
		if (entry && isPreviousEntry(entry)) history.back();
		else window.location.assign(entry?.path ?? viewer.dataset.close ?? '/');
	};

	viewer.addEventListener(
		'click',
		(event) => {
			if (event.defaultPrevented || event.button !== 0) return;
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
			if (!link) return;
			if (link.matches('[data-close]')) close();
			else if (link.pathname.startsWith('/p/')) go(link.href);
			else return;
			event.preventDefault();
		},
		{ signal },
	);

	const stage = viewer.querySelector<HTMLElement>('[data-stage]');
	const gestures = stage ? initStageGestures(stage, { prev, next }, (href) => go(href, 'swipe'), signal) : undefined;
	// The stage changes size, so a zoom laid out for the old one starts over.
	if (stage) initFullscreen(stage, () => gestures?.resetZoom(), signal);

	document.addEventListener(
		'keydown',
		(event) => {
			if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
			const target = event.target as HTMLElement | null;
			if (target?.closest('input, textarea, select, [contenteditable]')) return;
			if (event.key === 'ArrowLeft') go(prev);
			else if (event.key === 'ArrowRight') go(next);
			else if (event.key === 'f' || event.key === 'F') void toggleFullscreen();
			else if (event.key === 'Escape') {
				if (gestures?.isZoomed()) gestures.resetZoom();
				else if (isFullscreen()) void exitFullscreen();
				else if (!justExited()) close();
			} else return;
			event.preventDefault();
		},
		{ signal },
	);

	const closeLink = viewer.querySelector<HTMLAnchorElement>('a[data-close]');
	if (closeLink && entry) closeLink.href = entry.path;

	centreCurrentFrame(viewer);
	const onward = heading === 'prev' ? prev : next;
	// After a swap the page is already loaded, so read ahead at once.
	if (document.readyState === 'complete') readAhead(onward);
	else whenIdle(() => readAhead(onward));
}

/** Swaps in the viewer for `path` once its photo is ready to paint. */
async function show(path: string, how: How) {
	moving = true;
	try {
		const page = ahead?.path === path ? ahead.page : loadPage(path);
		ahead = undefined;
		const doc = await page;
		const incoming = doc?.querySelector<HTMLElement>('[data-viewer]');
		if (!doc || !incoming) {
			window.location.replace(path);
			return;
		}
		const fresh = document.importNode(incoming, true);
		// In full screen the next photo loads at full-screen size from the start.
		fitStage(fresh);
		const photo = fresh.querySelector<HTMLImageElement>('[data-stage] > picture > .photo');
		if (photo) await decoded(photo);

		const focused = document.activeElement?.closest('a[rel]')?.getAttribute('rel');
		let swapped = false;
		const swap = () => {
			if (swapped) return;
			swapped = true;
			document.title = doc.title;
			document.querySelector('[data-viewer]')?.replaceWith(fresh);
			history.replaceState(history.state, '', path);
			initViewer();
			if (focused) fresh.querySelector<HTMLElement>(`a[rel="${focused}"]`)?.focus();
			const stage = fresh.querySelector('[data-stage]');
			if (stage && stage.getBoundingClientRect().bottom < 0) window.scrollTo({ top: 0 });
		};

		// A swipe has already slid the photo into place; keys and links
		// cross-fade. A transition can be skipped (a hidden tab, another one
		// starting), so the swap never waits on it for long.
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (how === 'step' && !reduceMotion && document.visibilityState === 'visible' && document.startViewTransition) {
			const transition = document.startViewTransition(swap);
			transition.ready.catch(() => undefined);
			transition.finished.catch(() => undefined);
			await Promise.race([transition.updateCallbackDone.catch(() => undefined), sleep(1000)]);
		}
		swap();
	} catch {
		window.location.replace(path);
	} finally {
		moving = false;
	}
	if (!queued) return;
	const { side } = queued;
	queued = queued.count > 1 ? { side, count: queued.count - 1 } : undefined;
	const onward = document.querySelector<HTMLElement>('[data-viewer]')?.dataset[side];
	if (onward) {
		heading = side;
		void show(onward, 'step');
	} else queued = undefined;
}

/** Fetches the viewer page for `path`, or nothing if the server sent anything else. */
async function loadPage(path: string): Promise<Document | undefined> {
	try {
		const response = await fetch(path, {
			credentials: 'same-origin',
			headers: { accept: 'text/html' },
		});
		if (!response.ok || new URL(response.url).pathname !== path) return undefined;
		return new DOMParser().parseFromString(await response.text(), 'text/html');
	} catch {
		return undefined;
	}
}

function readAhead(path?: string) {
	if (!path || ahead?.path === path) return;
	ahead = { path, page: loadPage(path) };
}

/**
 * Resolves once the image is decoded, or after a short wait if it's slow or
 * fails. Browsers only decode attached images, so the photo's <picture> waits
 * in a hidden holder on this page and then goes back where it came from.
 */
async function decoded(image: HTMLImageElement): Promise<void> {
	const picture = image.closest('picture') ?? image;
	const spot = document.createComment('');
	picture.replaceWith(spot);
	const holder = document.createElement('div');
	holder.className = 'visually-hidden';
	holder.setAttribute('aria-hidden', 'true');
	holder.appendChild(picture);
	document.body.appendChild(holder);
	await Promise.race([image.decode().catch(() => undefined), sleep(DECODE_WAIT_MS)]);
	spot.replaceWith(picture);
	holder.remove();
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function whenIdle(run: () => void) {
	const idle = () =>
		'requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run, 300);
	if (document.readyState === 'complete') idle();
	else window.addEventListener('load', idle, { once: true });
}

/** Scrolls the film strip so the current frame sits in its middle. */
function centreCurrentFrame(viewer: HTMLElement) {
	const strip = viewer.querySelector<HTMLElement>('[data-strip] ol');
	const current = strip?.querySelector<HTMLElement>('[aria-current="page"]');
	if (!strip || !current) return;
	const frame = current.getBoundingClientRect();
	const box = strip.getBoundingClientRect();
	strip.scrollLeft += frame.left - box.left - (box.width - frame.width) / 2;
}
