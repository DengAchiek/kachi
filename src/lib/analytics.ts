const SESSION_KEY = 'kachi-analytics-session';
let fallbackSessionId: string | undefined;

function sessionId() {
  try {
    const current = sessionStorage.getItem(SESSION_KEY);
    if (current) return current;
    const created = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    fallbackSessionId ??= crypto.randomUUID();
    return fallbackSessionId;
  }
}

function send(path: string, payload: Record<string, string>) {
  try {
    void fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, sessionId: sessionId() }),
      keepalive: true,
    }).catch(() => undefined);
  } catch { /* Analytics must never interrupt shopping. */ }
}

export function recordPageView(path: string) {
  send('/api/analytics/visit', { path });
}

export function recordAddToBag(slug: string) {
  send('/api/analytics/event', { type: 'add_to_bag', slug });
}
