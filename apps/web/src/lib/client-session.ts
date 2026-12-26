export interface ClientSession {
  ok?: boolean;
  signedIn?: boolean;
  user?: { role: string; firstName: string } | null;
}

/**
 * The header and the shortlist both ask who is signed in on every navigation. Share one request between them and
 * reuse the answer briefly. Signing in or out drops the answer at once.
 */
const REUSE_MS = 15_000;
let cached: { at: number; promise: Promise<ClientSession | null> } | null = null;

export function fetchClientSession(): Promise<ClientSession | null> {
  if (cached && Date.now() - cached.at < REUSE_MS) return cached.promise;
  const promise = fetch("/api/auth/session", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<ClientSession>) : null))
    .then((j) => {
      if (!j) cached = null;
      return j;
    })
    .catch(() => {
      cached = null;
      return null;
    });
  cached = { at: Date.now(), promise };
  return promise;
}

if (typeof window !== "undefined") {
  // Registered when this module loads, so it runs before the components' own listeners ask again.
  window.addEventListener("justshadi:auth-changed", () => {
    cached = null;
  });
}
