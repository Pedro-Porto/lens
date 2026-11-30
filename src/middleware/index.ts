import { sequence } from 'astro:middleware';
import { httpsOnly } from './https-only.ts';
import { securityHeaders } from './security-headers.ts';
import { visitorGate } from './visitor-gate.ts';

// Outermost first: headers wrap every response, including the redirects and
// refusals the inner steps return.
export const onRequest = sequence(securityHeaders, httpsOnly, visitorGate);
