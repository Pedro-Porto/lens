// Photo viewer: ← / → move through the roll, Esc returns to it, a horizontal
// swipe on the photo does the same as the arrows, and the film strip opens
// centred on the current frame.

const SWIPE_MIN = 50;

export function initViewer() {
	const viewer = document.querySelector<HTMLElement>('[data-viewer]');
	if (!viewer) return;
	const { prev, next, close } = viewer.dataset;
	const go = (href?: string) => {
		if (href) window.location.assign(href);
	};

	document.addEventListener('keydown', (event) => {
		if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable]')) return;
		if (event.key === 'ArrowLeft') go(prev);
		else if (event.key === 'ArrowRight') go(next);
		else if (event.key === 'Escape') go(close);
		else return;
		event.preventDefault();
	});

	const stage = viewer.querySelector<HTMLElement>('[data-stage]');
	let start: { x: number; y: number; id: number } | undefined;
	stage?.addEventListener('pointerdown', (e) => {
		if (e.pointerType !== 'mouse') start = { x: e.clientX, y: e.clientY, id: e.pointerId };
	});
	stage?.addEventListener('pointerup', (e) => {
		if (!start || e.pointerId !== start.id) return;
		const dx = e.clientX - start.x;
		const dy = e.clientY - start.y;
		start = undefined;
		if (Math.abs(dx) > SWIPE_MIN && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? next : prev);
	});
	stage?.addEventListener('pointercancel', () => (start = undefined));

	const strip = viewer.querySelector<HTMLElement>('[data-strip] ol');
	const current = strip?.querySelector<HTMLElement>('[aria-current="page"]');
	if (strip && current) {
		const offset = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
		strip.scrollLeft = Math.max(0, offset);
	}
}
