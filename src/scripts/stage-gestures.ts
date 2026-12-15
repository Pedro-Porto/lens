// Touch and trackpad gestures on the photo stage.
//
// At normal size, a sideways drag pulls in the previous or next frame (laid
// just outside the stage) and letting go past a share of the stage, or with a
// flick, opens it. Once a drag is sideways the page can't scroll or refresh
// under it. Pinching zooms the photo itself around the fingers, never the
// page; while zoomed, one finger pans and a double tap zooms back out (or in,
// at normal size). On a computer a trackpad pinch zooms, and scrolling or
// dragging pans. As soon as a zoom starts, the largest rendition loads, and it
// replaces the one on screen once decoded, so the photo never goes blank.
//
// The photo moves as one GPU layer, which keeps it smooth, but the layer is
// painted at the size the photo is laid out at, and iPhone Safari paints a
// large image at normal size from a reduced copy of it. So once a zoomed
// photo comes to rest it is laid out at its zoomed size: the layer is
// painted from the full file, panning only moves it, and a further pinch
// scales a sharp layer rather than the reduced copy.

type Side = 'prev' | 'next';
type Point = { x: number; y: number };

/** Movement before a touch counts as a drag in one direction or the other. */
const DRAG_START = 8;
/** Share of the stage's width, or flick speed in px/ms, that completes a swipe. */
const SWIPE_DISTANCE = 0.22;
const SWIPE_SPEED = 0.45;
/** How far the photo gives past an edge: no frame on that side, or a zoomed photo's border. */
const EDGE_GIVE = 0.3;
const MAX_ZOOM = 4;
const DOUBLE_TAP_ZOOM = 2.5;
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_SLOP = 30;
const SETTLE_MS = 240;
/** Quiet time after a wheel or trackpad zoom before the photo counts as at rest. */
const REST_MS = 160;

export interface StageGestures {
	isZoomed(): boolean;
	resetZoom(): void;
}

type Gesture =
	/** One finger down, direction not decided yet. */
	| {
			kind: 'pending';
			start: Point;
			from: Point;
			last: { x: number; t: number };
			speed: number;
	  }
	| {
			kind: 'swipe' | 'pan';
			start: Point;
			from: Point;
			last: { x: number; t: number };
			speed: number;
	  }
	/** Two fingers: q is the photo point under their midpoint, in unscaled px from the photo's centre. */
	| { kind: 'pinch'; distance: number; scale: number; q: Point };

export function initStageGestures(
	stage: HTMLElement,
	hrefs: Record<Side, string | undefined>,
	go: (href?: string) => void,
	signal: AbortSignal,
): StageGestures | undefined {
	const photo = stage.querySelector<HTMLImageElement>(':scope > picture > .photo, :scope > .photo');
	if (!photo) return undefined;
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
	const neighbours = mountNeighbours(stage);

	let scale = 1;
	let offset: Point = { x: 0, y: 0 };
	let swipe = 0;
	let leaving = false;
	let gesture: Gesture | undefined;
	let fingers = 0;
	let lastTap: { t: number; p: Point } | undefined;

	// The scale the photo is laid out at: 1, or the zoom it last rested at
	// (see the top of this file). `shift` takes the enlarged box's centre to
	// where the normal one's would be; `base` is the normal box, relative to
	// the stage, kept while the photo is enlarged; `shown` is what the last
	// render put on screen, relative to the normal box.
	let laidOut = 1;
	let shift: Point = { x: 0, y: 0 };
	let base: { x: number; y: number; w: number; h: number } | undefined;
	let shown = { scale: 1, x: 0, y: 0 };

	const transformFor = () =>
		`translate3d(${offset.x + swipe + shift.x}px, ${offset.y + shift.y}px, 0) scale(${scale / laidOut})`;

	let restTimer = 0;
	const render = (settle: boolean) => {
		if (scale <= 1 && laidOut !== 1) unlayout();
		const animate = settle && !reduceMotion.matches;
		const transition = animate ? `transform ${SETTLE_MS}ms cubic-bezier(0.2, 0.7, 0.2, 1)` : 'none';
		const moved = scale !== 1 || offset.x || offset.y || swipe;
		photo.style.transition = transition;
		photo.style.transform = moved ? transformFor() : '';
		shown = { scale, x: offset.x + swipe, y: offset.y };
		for (const neighbour of Object.values(neighbours)) {
			neighbour.style.transition = transition;
			neighbour.style.transform = swipe ? `translate3d(${swipe}px, 0, 0)` : '';
		}
		stage.classList.toggle('is-zoomed', scale > 1);
		window.clearTimeout(restTimer);
		if (scale > 1) {
			sharpen();
			restTimer = window.setTimeout(rest, animate ? SETTLE_MS + 40 : settle ? 0 : REST_MS);
		}
	};

	/** Lays a resting zoomed photo out at its zoomed size, with nothing on screen moving. */
	const rest = () => {
		if (gesture || drag || swipe || leaving || scale <= 1 || scale === laidOut) return;
		baseBox();
		photo.style.transition = 'none';
		photo.style.transform = transformFor();
		const before = photo.getBoundingClientRect();
		photo.style.maxWidth = 'none';
		photo.style.maxHeight = 'none';
		photo.style.width = `${before.width}px`;
		photo.style.height = `${before.height}px`;
		photo.style.transform = 'none';
		const after = photo.getBoundingClientRect();
		laidOut = scale;
		shift = {
			x: before.left + before.width / 2 - (after.left + after.width / 2) - offset.x - swipe,
			y: before.top + before.height / 2 - (after.top + after.height / 2) - offset.y,
		};
		photo.style.transform = transformFor();
	};

	/** Back to the normal layout, the photo where it was on screen, ready to animate from there. */
	const unlayout = () => {
		photo.style.transition = 'none';
		for (const property of ['width', 'height', 'max-width', 'max-height']) photo.style.removeProperty(property);
		laidOut = 1;
		shift = { x: 0, y: 0 };
		photo.style.transform = `translate3d(${shown.x}px, ${shown.y}px, 0) scale(${shown.scale})`;
		void photo.offsetWidth;
	};

	// A stage that changes size moves the normal box: measure it again.
	const resized = new ResizeObserver(() => {
		if (laidOut === 1) return;
		unlayout();
		offset = bounded(offset, scale);
		render(false);
	});
	resized.observe(stage);
	signal.addEventListener('abort', () => resized.disconnect(), { once: true });

	/** The photo's box at normal size, relative to the stage. */
	const baseBox = () => {
		if (laidOut === 1 || !base) {
			base = { x: photo.offsetLeft, y: photo.offsetTop, w: photo.offsetWidth, h: photo.offsetHeight };
		}
		return base;
	};

	/** The photo's centre before any transform, in viewport coordinates. */
	const centre = (): Point => {
		const box = stage.getBoundingClientRect();
		const b = baseBox();
		return { x: box.left + b.x + b.w / 2, y: box.top + b.y + b.h / 2 };
	};

	/** The nearest offset that keeps a zoomed photo covering the stage on any axis it overflows. */
	const bounded = (o: Point, s: number): Point => {
		const box = stage.getBoundingClientRect();
		const c = centre();
		const axis = (value: number, mid: number, half: number, lo: number, hi: number) =>
			half * 2 <= hi - lo ? 0 : Math.min(lo - mid + half, Math.max(hi - mid - half, value));
		const b = baseBox();
		return {
			x: axis(o.x, c.x, (b.w * s) / 2, box.left, box.right),
			y: axis(o.y, c.y, (b.h * s) / 2, box.top, box.bottom),
		};
	};

	/** Past the bounds the photo gives, like the edge of a scroll. */
	const giving = (o: Point, s: number): Point => {
		const b = bounded(o, s);
		return {
			x: b.x + (o.x - b.x) * EDGE_GIVE,
			y: b.y + (o.y - b.y) * EDGE_GIVE,
		};
	};

	const zoomAround = (p: Point, next: number) => {
		const c = centre();
		const q = {
			x: (p.x - c.x - offset.x) / scale,
			y: (p.y - c.y - offset.y) / scale,
		};
		scale = next;
		offset = { x: p.x - c.x - next * q.x, y: p.y - c.y - next * q.y };
	};

	// Zoomed in, the photo gets the largest rendition there is, once per page.
	// It loads off screen and goes in once decoded; until then, and if it
	// fails to load, the rendition on screen stays. Safari can refuse to
	// decode a very large image ahead of time and still draw it, so a file
	// that loaded goes in even then.
	let sharpening = false;
	const sharpen = () => {
		if (sharpening) return;
		sharpening = true;
		const largest = largestRendition(photo);
		if (!largest) return;
		const loader = new Image();
		const loaded = new Promise<void>((resolve, reject) => {
			loader.addEventListener('load', () => resolve(), { once: true });
			loader.addEventListener('error', reject, { once: true });
		});
		loader.src = largest.url;
		loader
			.decode()
			.catch(() => loaded)
			.then(
				() => showOnly(photo, largest),
				() => undefined,
			);
	};

	const settleZoom = () => {
		if (scale < 1.02) {
			scale = 1;
			offset = { x: 0, y: 0 };
		} else {
			if (scale > MAX_ZOOM) zoomAround(centre(), MAX_ZOOM);
			offset = bounded(offset, scale);
		}
		render(true);
	};

	const resetZoom = () => {
		scale = 1;
		offset = { x: 0, y: 0 };
		render(true);
	};

	const toggleZoomAt = (p: Point) => {
		if (scale > 1) {
			resetZoom();
			return;
		}
		zoomAround(p, DOUBLE_TAP_ZOOM);
		offset = bounded(offset, scale);
		render(true);
	};

	const finishSwipe = (g: { speed: number }, completed: boolean) => {
		const side: Side = swipe < 0 ? 'next' : 'prev';
		const href = hrefs[side];
		const flicked = Math.abs(g.speed) > SWIPE_SPEED && Math.sign(g.speed) === Math.sign(swipe);
		if (completed && href && (Math.abs(swipe) > stage.clientWidth * SWIPE_DISTANCE || flicked)) {
			leaving = true;
			const neighbour = neighbours[side];
			const distance = neighbour ? neighbour.offsetWidth + swipeGap(stage) : stage.clientWidth;
			swipe = side === 'next' ? -distance : distance;
			render(true);
			window.setTimeout(() => go(href), reduceMotion.matches ? 0 : SETTLE_MS);
		} else {
			swipe = 0;
			render(true);
		}
	};

	const point = (t: Touch): Point => ({ x: t.clientX, y: t.clientY });
	const between = (a: Touch, b: Touch) => ({
		mid: { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 },
		distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
	});
	const oneFinger = (p: Point, t: number, kind: 'pending' | 'pan'): Gesture => ({
		kind,
		start: p,
		from: { ...offset },
		last: { x: p.x, t },
		speed: 0,
	});

	// Touches and clicks on the stage's own controls (the full-screen button) aren't gestures.
	const onControl = (e: Event) => e.target instanceof Element && e.target.closest('button') !== null;

	stage.addEventListener(
		'touchstart',
		(e) => {
			fingers = e.touches.length;
			if (leaving) return;
			if (onControl(e)) {
				gesture = undefined;
				return;
			}
			if (e.touches.length >= 2) {
				// A second finger turns any swipe into a pinch.
				if (swipe) {
					swipe = 0;
					render(true);
				}
				const [a, b] = [e.touches[0], e.touches[1]];
				const { mid, distance } = between(a, b);
				const c = centre();
				gesture = {
					kind: 'pinch',
					distance,
					scale,
					q: {
						x: (mid.x - c.x - offset.x) / scale,
						y: (mid.y - c.y - offset.y) / scale,
					},
				};
				e.preventDefault();
				return;
			}
			gesture = oneFinger(point(e.touches[0]), e.timeStamp, scale > 1 ? 'pan' : 'pending');
		},
		{ passive: false },
	);

	stage.addEventListener(
		'touchmove',
		(e) => {
			if (!gesture || leaving) return;
			if (gesture.kind === 'pinch') {
				if (e.touches.length < 2) return;
				const { mid, distance } = between(e.touches[0], e.touches[1]);
				const c = centre();
				scale = Math.min(MAX_ZOOM * 1.2, Math.max(0.85, (gesture.scale * distance) / gesture.distance));
				offset = {
					x: mid.x - c.x - scale * gesture.q.x,
					y: mid.y - c.y - scale * gesture.q.y,
				};
				render(false);
				e.preventDefault();
				return;
			}

			const p = point(e.touches[0]);
			const dx = p.x - gesture.start.x;
			const dy = p.y - gesture.start.y;
			if (gesture.kind === 'pending') {
				if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_START) return;
				if (Math.abs(dy) >= Math.abs(dx)) {
					// A vertical drag at normal size scrolls the page.
					gesture = undefined;
					return;
				}
				gesture = { ...gesture, kind: 'swipe' };
			}
			e.preventDefault();

			const elapsed = e.timeStamp - gesture.last.t;
			if (elapsed > 0) gesture.speed = (p.x - gesture.last.x) / elapsed;
			gesture.last = { x: p.x, t: e.timeStamp };

			if (gesture.kind === 'pan') {
				offset = giving({ x: gesture.from.x + dx, y: gesture.from.y + dy }, scale);
			} else {
				swipe = hrefs[dx < 0 ? 'next' : 'prev'] ? dx : dx * EDGE_GIVE;
			}
			render(false);
		},
		{ passive: false },
	);

	stage.addEventListener('touchend', (e) => {
		fingers = e.touches.length;
		const g = gesture;
		if (!g || leaving) return;

		if (g.kind === 'pinch') {
			if (e.touches.length === 1) {
				// One finger stays down: carry on panning with it.
				gesture = oneFinger(point(e.touches[0]), e.timeStamp, 'pan');
			} else if (e.touches.length === 0) {
				gesture = undefined;
				settleZoom();
			}
			return;
		}
		if (e.touches.length > 0) return;
		gesture = undefined;

		if (g.kind === 'swipe') finishSwipe(g, true);
		else if (g.kind === 'pan') {
			offset = bounded(offset, scale);
			render(true);
		}

		// A tap that didn't move: two in quick succession zoom.
		const p = point(e.changedTouches[0]);
		const still = Math.hypot(p.x - g.start.x, p.y - g.start.y) < DRAG_START;
		if (!still) return;
		if (
			lastTap &&
			e.timeStamp - lastTap.t < DOUBLE_TAP_MS &&
			Math.hypot(p.x - lastTap.p.x, p.y - lastTap.p.y) < DOUBLE_TAP_SLOP
		) {
			lastTap = undefined;
			e.preventDefault();
			toggleZoomAt(p);
		} else {
			lastTap = { t: e.timeStamp, p };
		}
	});

	stage.addEventListener('touchcancel', (e) => {
		fingers = e.touches.length;
		const g = gesture;
		gesture = undefined;
		if (!g || leaving) return;
		if (g.kind === 'swipe') finishSwipe(g, false);
		else settleZoom();
	});

	// Trackpad pinches arrive as ctrl + wheel (Chrome, Firefox, Edge).
	stage.addEventListener(
		'wheel',
		(e) => {
			if (leaving) return;
			if (e.ctrlKey) {
				e.preventDefault();
				const next = Math.min(MAX_ZOOM, Math.max(1, scale * Math.exp(-e.deltaY * 0.01)));
				zoomAround({ x: e.clientX, y: e.clientY }, next);
				if (scale <= 1.001) {
					scale = 1;
					offset = { x: 0, y: 0 };
				}
				offset = bounded(offset, scale);
				render(false);
			} else if (scale > 1) {
				e.preventDefault();
				offset = bounded({ x: offset.x - e.deltaX, y: offset.y - e.deltaY }, scale);
				render(false);
			}
		},
		{ passive: false },
	);

	// Safari sends trackpad pinches as gesture events; on iPhone it sends them
	// alongside the touches handled above, so there they only stop page zoom.
	let gestureFrom = 1;
	const onGesture = (e: Event) => {
		e.preventDefault();
		if (fingers > 0 || leaving) return;
		const g = e as Event & { scale: number; clientX: number; clientY: number };
		if (e.type === 'gesturestart') gestureFrom = scale;
		else if (e.type === 'gesturechange') {
			zoomAround({ x: g.clientX, y: g.clientY }, Math.min(MAX_ZOOM, Math.max(1, gestureFrom * g.scale)));
			offset = bounded(offset, scale);
			render(false);
		} else settleZoom();
	};
	for (const type of ['gesturestart', 'gesturechange', 'gestureend']) stage.addEventListener(type, onGesture);

	// Mouse drag pans a zoomed photo.
	let drag: { id: number; start: Point; from: Point } | undefined;
	stage.addEventListener('pointerdown', (e) => {
		if (e.pointerType !== 'mouse' || e.button !== 0 || scale <= 1 || onControl(e)) return;
		drag = {
			id: e.pointerId,
			start: { x: e.clientX, y: e.clientY },
			from: { ...offset },
		};
		stage.setPointerCapture(e.pointerId);
		stage.classList.add('is-panning');
		e.preventDefault();
	});
	stage.addEventListener('pointermove', (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		offset = giving(
			{
				x: drag.from.x + e.clientX - drag.start.x,
				y: drag.from.y + e.clientY - drag.start.y,
			},
			scale,
		);
		render(false);
	});
	const endDrag = (e: PointerEvent) => {
		if (!drag || e.pointerId !== drag.id) return;
		drag = undefined;
		stage.classList.remove('is-panning');
		offset = bounded(offset, scale);
		render(true);
	};
	stage.addEventListener('pointerup', endDrag);
	stage.addEventListener('pointercancel', endDrag);

	// Coming back to this page from history: put everything where it started.
	window.addEventListener(
		'pageshow',
		(e) => {
			if (!e.persisted) return;
			leaving = false;
			gesture = undefined;
			swipe = 0;
			scale = 1;
			offset = { x: 0, y: 0 };
			render(false);
		},
		{ signal },
	);

	return { isZoomed: () => scale > 1, resetZoom };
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
	const idle = () =>
		'requestIdleCallback' in window ? requestIdleCallback(mount, { timeout: 1500 }) : setTimeout(mount, 200);
	if (document.readyState === 'complete') idle();
	else window.addEventListener('load', idle, { once: true });
	return neighbours;
}

type Rendition = { url: string; width: number };

/** The widest rendition (the photo's full size), or nothing if that is the one on screen. */
function largestRendition(photo: HTMLImageElement): Rendition | undefined {
	let largest: Rendition | undefined;
	for (const candidate of photo.srcset.split(',')) {
		const [url, descriptor] = candidate.trim().split(/\s+/);
		const width = Number.parseInt(descriptor ?? '', 10);
		if (url && width > (largest?.width ?? 0)) largest = { url: new URL(url, location.href).href, width };
	}
	return largest && largest.url !== photo.currentSrc ? largest : undefined;
}

/**
 * Makes the photo show one rendition and nothing else. Its `w` descriptor and
 * the <img>'s `sizes` stay as they were, so the laid-out size doesn't move.
 * The file is already decoded, so the swap is instant.
 */
function showOnly(photo: HTMLImageElement, { url, width }: Rendition) {
	photo.srcset = `${url} ${width}w`;
	photo.dataset.largest = '';
}

function swipeGap(stage: HTMLElement): number {
	return parseFloat(getComputedStyle(stage).getPropertyValue('--swipe-gap')) || 0;
}
