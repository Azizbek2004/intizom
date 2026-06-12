const PREFIX = 'intizom_v1_';

export function cacheGet<T>(uid: string, key: string): T | null {
  try {
    const raw = localStorage.getItem(`${PREFIX}${uid}_${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function cacheSet<T>(uid: string, key: string, data: T): void {
  try {
    localStorage.setItem(`${PREFIX}${uid}_${key}`, JSON.stringify(data));
  } catch {
    // Storage full or private mode — ignore
  }
}

export function cacheRemove(uid: string, key: string): void {
  try {
    localStorage.removeItem(`${PREFIX}${uid}_${key}`);
  } catch {
    // ignore
  }
}
