import { SRC_PATTERN, UTM_KEYS, type Attribution } from "./validation";

/**
 * Captures where a visitor came from (UTM tags, ?src= / ?ref= partner id, referring site)
 * so it survives scrolling, reloads and coming back later from the same link.
 *
 * Stored in localStorage: campaign tags and timestamps only — no contact data, no device or
 * analytics identifiers. Expires after 90 days. If storage is blocked (private mode, in-app
 * browsers) the values live in memory for the current page view, which is enough because the
 * form is on the same page.
 */

const KEY = "jetis_attribution_v1";
const TTL_MS = 90 * 86_400_000;

type Stored = { first: Attribution; last: Attribution; savedAt: number };

let memory: Stored | null = null;

function read(): Stored | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return memory;
    const parsed = JSON.parse(raw) as Stored;
    if (!parsed || typeof parsed.savedAt !== "number" || Date.now() - parsed.savedAt > TTL_MS) {
      window.localStorage.removeItem(KEY);
      return memory;
    }
    return parsed;
  } catch {
    return memory;
  }
}

function write(value: Stored) {
  memory = value;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* storage unavailable: keep the in-memory copy */
  }
}

/** Reads the current URL and referrer; call once on page load. */
export function captureAttribution(): void {
  const url = new URL(window.location.href);
  const params = url.searchParams;
  const now = new Date().toISOString();

  const touch: Attribution = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim();
    if (value) touch[key] = value.slice(0, 200);
  }
  const src = (params.get("src") ?? params.get("ref"))?.trim();
  if (src && SRC_PATTERN.test(src)) touch.src = src;

  let referrer: string | undefined;
  try {
    if (document.referrer) {
      const ref = new URL(document.referrer);
      if (ref.host !== url.host) referrer = `${ref.origin}${ref.pathname}`.slice(0, 300);
    }
  } catch {
    /* ignore malformed referrer */
  }
  if (referrer) touch.referrer = referrer;

  // Landing URL: path plus only the whitelisted tags, never other query params.
  const kept = new URLSearchParams();
  for (const key of [...UTM_KEYS, "src", "ref"]) {
    const value = params.get(key);
    if (value) kept.set(key, value.slice(0, 200));
  }
  const query = kept.toString();
  touch.landing_url = `${url.pathname}${query ? `?${query}` : ""}`.slice(0, 500);

  const hasCampaign = Boolean(touch.src || UTM_KEYS.some((k) => touch[k]) || touch.referrer);
  const stored = read();

  if (!stored) {
    write({
      first: { ...touch, first_touch_at: now, last_touch_at: now },
      last: { ...touch, last_touch_at: now },
      savedAt: Date.now(),
    });
    return;
  }
  // A plain revisit (no tags, no outside referrer) does not overwrite the campaign source.
  if (hasCampaign) {
    write({ first: stored.first, last: { ...touch, last_touch_at: now }, savedAt: Date.now() });
  } else {
    write({ ...stored, last: { ...stored.last, last_touch_at: now }, savedAt: Date.now() });
  }
}

export function getAttribution(): { first: Attribution; last: Attribution } | null {
  const stored = read();
  return stored ? { first: stored.first, last: stored.last } : null;
}
