import * as Sentry from '@sentry/react';

// Matches an email address anywhere in a string — used to scrub breadcrumbs
// below. Deliberately loose (doesn't validate TLDs etc.) since the goal is
// "does this look like PII", not RFC 5322 correctness.
const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

function containsEmail(value) {
  return typeof value === 'string' && EMAIL_PATTERN.test(value);
}

// Defence in depth: even with the two console.log(email) call sites removed,
// a future stray log shouldn't be able to put an email address into a Sentry
// breadcrumb. Drops (rather than redacts) any breadcrumb whose message or
// console-argument data contains something that looks like an email.
function scrubBreadcrumb(breadcrumb) {
  if (containsEmail(breadcrumb.message)) return null;
  const args = breadcrumb.data?.arguments;
  if (Array.isArray(args) && args.some((a) => containsEmail(typeof a === 'string' ? a : JSON.stringify(a)))) {
    return null;
  }
  return breadcrumb;
}

export function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return; // No-op when DSN is not configured (local dev default)

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE, // 'production' | 'development'
    enabled: import.meta.env.PROD,     // Never sends from `vite dev` — no dev noise in alerts

    // Capture 10% of transactions for performance monitoring in prod.
    // Set to 0 to disable performance monitoring entirely.
    tracesSampleRate: 0.1,

    // Session replay explicitly disabled — this app handles sensitive mental-health content.
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,

    // NOTE: this does NOT disable the default integrations (breadcrumbs, global
    // handlers, etc.) — an `integrations` array only appends to the SDK's
    // auto-computed defaults, it never replaces them. There is no replay
    // integration in the default set to begin with, so this line doesn't do
    // anything; it's kept at [] only as a place to add integrations later.
    integrations: [],

    beforeBreadcrumb: scrubBreadcrumb,
  });
}

// Re-export so callers don't need to import @sentry/react directly.
export { Sentry };
