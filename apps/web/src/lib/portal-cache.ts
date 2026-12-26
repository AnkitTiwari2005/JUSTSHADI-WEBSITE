/**
 * Remembers the last answer of a member-portal request for as long as the tab stays open, so going back to a section
 * shows it straight away while a fresh copy is fetched. Memory only (never written to disk), and emptied whenever the
 * signed-in account changes.
 */
const store = new Map<string, unknown>();

export function peekPortal<T>(url: string): T | undefined {
  return store.get(url) as T | undefined;
}

export function rememberPortal(url: string, data: unknown): void {
  store.set(url, data);
}

export function clearPortalCache(): void {
  store.clear();
}

if (typeof window !== "undefined") {
  window.addEventListener("justshadi:auth-changed", clearPortalCache);
}
