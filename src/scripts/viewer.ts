// Photo viewer: ← / → move through the roll, Esc returns to the page the viewer
// was opened from, dragging the photo sideways pulls in the next or previous
// frame, and the film strip opens centred on the current frame.
//
// Moving between photos replaces the history entry instead of adding one, so
// the browser's back button, like Esc, leaves the viewer in one step.

import { isPreviousEntry, returnTo } from './return-to.ts';

type Side = 'prev' | 'next';

/** Movement before a touch counts as a drag in one direction or the other. */
const DRAG_START = 8;
/** Share of the stage's width, or flick speed in px/ms, that completes a swipe. */
const SWIPE_DISTANCE = 0.22;
const SWIPE_SPEED = 0.45;
/** How far the photo gives when there is no frame on that side. */
const EDGE_GIVE = 0.25;
const SETTLE_MS = 240;

export function initViewer() {
	const viewer = document.querySelector<HTMLElement>('[data-viewer]');
	if (!viewer) return;
	const { prev, next } = viewer.dataset;
	const entry = returnTo();
	const go = (href?: string) => {
		if (href) window.location.replace(href);
	};
	const close = () => {
		if (entry && isPreviousEntry(entry)) history.back();
		else window.location.assign(entry?.path ?? viewer.dataset.close ?? '/');
	};

	viewer.addEventListener('click', (event) => {
		if (event.defaultPrevented || event.button !== 0) return;
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
		if (!link) return;
		if (link.matches('[data-close]')) close();
		else if (link.pathname.startsWith('/p/')) go(link.href);
		else return;
		event.preventDefault();
	});

	document.addEventListener('keydown', (event) => {
		if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable]')) return;
		if (event.key === 'ArrowLeft') go(prev);
		else if (event.key === 'ArrowRight') go(next);
		else if (event.key === 'Escape') close();
		else return;
		event.preventDefault();
	});

	const stage = viewer.querySelector<HTMLElement>('[data-stage]');
	if (stage) initSwipe(stage, { prev, next }, go);

	const closeLink = viewer.querySelector<HTMLAnchorElement>('a[data-close]');
	if (closeLink && entry) closeLink.href = entry.path;

	centreCurrentFrame(viewer);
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

/**
 * Touch swipes. The photo follows the finger with its neighbour coming in
 * beside it; letting go past a quarter of the stage, or with a flick, slides
 * the neighbour home and opens its page. Vertical drags stay page scrolls.
 */
function initSwipe(stage: HTMLElement, hrefs: Record<Side, string | undefined>, go: (href?: string) => void) {
	const photo = stage.querySelector<HTMLElement>(':scope > picture > .photo, :scope > .photo');
	if (!photo) return;
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
	const neighbours = mountNeighbours(stage);
	const moving = () => [photo, ...Object.values(neighbours)];

	let drag: { id: number; x: number; y: number; dx: number; axis?: 'x' | 'y'; last: { x: number; t: number }; speed: number } | undefined;
	let leaving = false;

	const place = (dx: number, settle: boolean) => {
		const transition = settle && !reduceMotion.matches ? `transform ${SETTLE_MS}ms cubic-bezier(0.2, 0.7, 0.2, 1)` : 'none';
		for (const el of moving()) {
			el.style.transition = transition;
			el.style.transform = dx ? `translate3d(${dx}px, 0, 0)` : '';
		}
	};

	stage.addEventListener('pointerdown', (e) => {
		if (e.pointerType === 'mouse' || leaving || drag) return;
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, last: { x: e.clientX, t: e.timeStamp }, speed: 0 };
	});

	stage.addEventListener('pointermove', (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		const dx = e.clientX - drag.x;
		const dy = e.clientY - drag.y;
		if (!drag.axis) {
			if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_START) return;
			drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
		}
		if (drag.axis === 'y') return;
		const elapsed = e.timeStamp - drag.last.t;
		if (elapsed > 0) drag.speed = (e.clientX - drag.last.x) / elapsed;
		drag.last = { x: e.clientX, t: e.timeStamp };
		drag.dx = hrefs[dx < 0 ? 'next' : 'prev'] ? dx : dx * EDGE_GIVE;
		place(drag.dx, false);
	});

	const release = (e: PointerEvent) => {
		if (!drag || e.pointerId !== drag.id) return;
		const { axis, dx, speed } = drag;
		drag = undefined;
		if (axis !== 'x') return;
		const side: Side = dx < 0 ? 'next' : 'prev';
		const href = hrefs[side];
		const width = stage.clientWidth;
		const flicked = Math.abs(speed) > SWIPE_SPEED && Math.sign(speed) === Math.sign(dx);
		if (e.type === 'pointerup' && href && (Math.abs(dx) > width * SWIPE_DISTANCE || flicked)) {
			leaving = true;
			const neighbour = neighbours[side];
			const distance = neighbour ? neighbour.offsetWidth + swipeGap(stage) : width;
			place(side === 'next' ? -distance : distance, true);
			window.setTimeout(() => go(href), reduceMotion.matches ? 0 : SETTLE_MS);
		} else {
			place(0, true);
		}
	};
	stage.addEventListener('pointerup', release);
	stage.addEventListener('pointercancel', release);

	// Coming back to this page from history: put everything where it started.
	window.addEventListener('pageshow', (e) => {
		if (!e.persisted) return;
		leaving = false;
		place(0, false);
	});
}

/**
 * Lays the previous and next frames just outside the stage once this page is
 * idle. Their images load then, so a swipe or an arrow key shows the next
 * frame at once. Only images are fetched, never pages: pages are not
 * cacheable, and prefetching them would count twice against the rate limit.
 */
function mountNeighbours(stage: HTMLElement): Partial<Record<Side, HTMLElement>> {
	const neighbours: Partial<Record<Side, HTMLElement>> = {};
	const templates = stage.querySelectorAll<HTMLTemplateElement>('template[data-neighbour]');
	const mount = () => {
		for (const template of templates) {
			const side = template.dataset.neighbour as Side;
			const holder = document.createElement('div');
			holder.className = 'neighbour';
			holder.dataset.side = side;
			holder.setAttribute('aria-hidden', 'true');
			holder.appendChild(template.content.cloneNode(true));
			stage.appendChild(holder);
			neighbours[side] = holder;
		}
	};
	const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(mount, { timeout: 1500 }) : setTimeout(mount, 200));
	if (document.readyState === 'complete') idle();
	else window.addEventListener('load', idle, { once: true });
	return neighbours;
}

function swipeGap(stage: HTMLElement): number {
	return parseFloat(getComputedStyle(stage).getPropertyValue('--swipe-gap')) || 0;
}
