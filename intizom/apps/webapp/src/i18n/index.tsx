import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { onSnapshot, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';

// ─── Translations ─────────────────────────────────────────────────────────────

import en from './en.json';
import uz from './uz.json';
import ru from './ru.json';

const TRANSLATIONS = { en, uz, ru } as const;
export type Lang = keyof typeof TRANSLATIONS;

// ─── Context ──────────────────────────────────────────────────────────────────

type TFn = (key: string, vars?: Record<string, string | number>) => string;

const I18nContext = createContext<TFn>(() => '');
const LangContext = createContext<Lang>('uz');

/** Resolve a dotted key path like "today.greeting" into a string. */
function resolve(obj: unknown, key: string): string {
  const parts = key.split('.');
  let cursor: unknown = obj;
  for (const part of parts) {
    if (cursor == null || typeof cursor !== 'object') return key;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return typeof cursor === 'string' ? cursor : key;
}

// ─── Provider ─────────────────────────────────────────────────────────────────

interface Props {
  uid: string;
  children: ReactNode;
}

/**
 * Loads the user's language preference from Firestore (same `users/{uid}` doc that
 * the rest of the app reads) and provides a type-safe `t()` function to all children.
 * Defaults to Uzbek while loading — the primary market.
 */
export function I18nProvider({ uid, children }: Props) {
  const [lang, setLang] = useState<Lang>('uz');

  useEffect(() => {
    return onSnapshot(doc(db, 'users', uid), (snap) => {
      if (!snap.exists()) return;
      const userLang = snap.data()?.language;
      if (userLang in TRANSLATIONS) setLang(userLang as Lang);
    });
  }, [uid]);

  const t = useCallback<TFn>(
    (key, vars) => {
      const raw = resolve(TRANSLATIONS[lang], key);
      if (!vars) return raw;
      return raw.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? `{{${k}}}`));
    },
    [lang]
  );

  return (
    <LangContext.Provider value={lang}>
      <I18nContext.Provider value={t}>{children}</I18nContext.Provider>
    </LangContext.Provider>
  );
}

/** Returns the `t(key, vars?)` translation function. */
export function useT(): TFn {
  return useContext(I18nContext);
}

/** Returns the active UI language code. */
export function useLang(): Lang {
  return useContext(LangContext);
}
