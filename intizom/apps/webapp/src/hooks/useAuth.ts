import { useEffect, useState } from 'react';
import {
  signInWithCustomToken,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { WebApp } from '../lib/telegram';

export type AuthStatus =
  | { status: 'loading' }
  | { status: 'browser' }            // not in Telegram — show browser login
  | { status: 'not_linked' }         // in Telegram but account not linked
  | { status: 'error'; message: string }
  | { status: 'authenticated'; user: User };

export function useAuth(): AuthStatus {
  const [state, setState] = useState<AuthStatus>({ status: 'loading' });

  useEffect(() => {
    const initData = WebApp?.initData;

    // ── Browser mode: no Telegram context ────────────────────────────────────
    if (!initData) {
      // Check for an existing Firebase session first
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
          setState({ status: 'authenticated', user });
        } else {
          setState({ status: 'browser' });
        }
      });
      return unsubscribe;
    }

    // ── Telegram Mini App mode ────────────────────────────────────────────────
    let fetchResolved = false;

    const botAuthUrl = import.meta.env.VITE_BOT_AUTH_URL;
    if (!botAuthUrl) {
      setState({ status: 'error', message: 'VITE_BOT_AUTH_URL not configured' });
      return;
    }

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (!fetchResolved && user) {
        setState({ status: 'authenticated', user });
      }
    });

    WebApp?.ready();
    WebApp?.expand();

    fetch(botAuthUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData }),
    })
      .then(async (res) => {
        fetchResolved = true;
        unsubscribeAuth();
        if (res.status === 409) {
          setState({ status: 'not_linked' });
          return;
        }
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          setState({ status: 'error', message: body.error || `Auth error ${res.status}` });
          return;
        }
        const { customToken } = await res.json();
        const credential = await signInWithCustomToken(auth, customToken);
        setState({ status: 'authenticated', user: credential.user });
      })
      .catch((err) => {
        fetchResolved = true;
        unsubscribeAuth();
        setState({ status: 'error', message: err.message });
      });

    return () => {
      unsubscribeAuth();
    };
  }, []);

  return state;
}

// ── Browser auth helpers (used by BrowserLoginScreen) ────────────────────────

export async function browserSignInEmail(email: string, password: string): Promise<string | null> {
  try {
    await signInWithEmailAndPassword(auth, email, password);
    return null;
  } catch (err: any) {
    if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
      return 'Invalid email or password.';
    }
    return err.message || 'Sign-in failed.';
  }
}

export async function browserSignUpEmail(email: string, password: string): Promise<string | null> {
  try {
    await createUserWithEmailAndPassword(auth, email, password);
    return null;
  } catch (err: any) {
    if (err.code === 'auth/email-already-in-use') return 'Email already in use.';
    if (err.code === 'auth/weak-password') return 'Password must be at least 6 characters.';
    return err.message || 'Sign-up failed.';
  }
}

export async function browserSignInGoogle(): Promise<string | null> {
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
    return null;
  } catch (err: any) {
    if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') return null;
    return err.message || 'Google sign-in failed.';
  }
}
