// Routes the middleware treats specially. Values match Astro's routePattern.

/** The Turnstile check: the only page reachable without a session. */
export const GATE_PATH = '/gate';

/** Photo renditions from the private bucket. */
export const IMAGE_ROUTE = '/i/[id]/[file]';
