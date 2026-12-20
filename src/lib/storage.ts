// Drafts live only in this browser (localStorage). Nothing is stored on a server.

const CURRENT = "briefready:v1:current";
const DRAFTS = "briefready:v1:drafts";

export interface Draft<T> {
  id: string;
  title: string;
  savedAt: number;
  snapshot: T;
}

export function loadCurrent<T>(): T | null {
  try {
    const raw = localStorage.getItem(CURRENT);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveCurrent<T>(snapshot: T) {
  try {
    localStorage.setItem(CURRENT, JSON.stringify(snapshot));
  } catch {
    /* storage full or disabled */
  }
}

export function listDrafts<T>(): Draft<T>[] {
  try {
    return JSON.parse(localStorage.getItem(DRAFTS) ?? "[]") as Draft<T>[];
  } catch {
    return [];
  }
}

export function saveDraft<T>(title: string, snapshot: T): Draft<T>[] {
  const drafts = listDrafts<T>();
  const d: Draft<T> = { id: `${Date.now().toString(36)}`, title, savedAt: Date.now(), snapshot };
  const next = [d, ...drafts].slice(0, 20);
  localStorage.setItem(DRAFTS, JSON.stringify(next));
  return next;
}

export function deleteDraft<T>(id: string): Draft<T>[] {
  const next = listDrafts<T>().filter((d) => d.id !== id);
  localStorage.setItem(DRAFTS, JSON.stringify(next));
  return next;
}

export function clearAll() {
  localStorage.removeItem(CURRENT);
  localStorage.removeItem(DRAFTS);
}
