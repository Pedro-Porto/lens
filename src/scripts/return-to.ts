// Where closing the photo viewer goes. Every page outside the viewer records
// itself for the tab, and the viewer reads it back. The site sends no
// referrer, so the browser can't tell the viewer where the visitor came from.

const KEY = 'lens:return-to';
const NOT_A_RETURN = /^\/(?:p\/|gate$)/;

export interface ReturnTo {
	path: string;
	/** The page's history entry, when the browser has the Navigation API. */
	entry?: string;
}

interface NavigationLike {
	currentEntry: { key: string; index: number } | null;
	entries(): { key: string }[];
}

const navigation = (window as { navigation?: NavigationLike }).navigation;

/** Records this page, now and whenever the browser restores it from history. */
export function rememberPage() {
	const remember = () => {
		const { pathname, search } = window.location;
		if (NOT_A_RETURN.test(pathname)) return;
		const record: ReturnTo = { path: pathname + search, entry: navigation?.currentEntry?.key };
		try {
			sessionStorage.setItem(KEY, JSON.stringify(record));
		} catch {
			// Storage is off; closing the viewer falls back to the roll.
		}
	};
	window.addEventListener('pageshow', remember);
}

/** The last page outside the viewer in this tab, if any. */
export function returnTo(): ReturnTo | undefined {
	try {
		const stored = sessionStorage.getItem(KEY);
		return stored ? (JSON.parse(stored) as ReturnTo) : undefined;
	} catch {
		return undefined;
	}
}

/**
 * Whether one step back in history is that page, so going back restores its
 * scroll position. The Navigation API hides other entries' URLs under the
 * site's no-referrer policy, but not their keys.
 */
export function isPreviousEntry(page: ReturnTo): boolean {
	const current = navigation?.currentEntry;
	if (!current || !page.entry) return false;
	return navigation.entries()[current.index - 1]?.key === page.entry;
}
