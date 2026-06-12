import { useState, useEffect, type ReactNode } from 'react';
import './App.css';
import { useAuth } from './hooks/useAuth';
import { auth, firebaseConfigured } from './lib/firebase';
import { applyTelegramTheme } from './lib/telegram';
import { ensureUserProfile } from './hooks/useFirestoreData';
import { I18nProvider, useT } from './i18n';
import { LoadingScreen } from './screens/LoadingScreen';
import { NotLinkedScreen } from './screens/NotLinkedScreen';
import { BrowserLoginScreen } from './screens/BrowserLoginScreen';
import { TodayScreen } from './screens/TodayScreen';
import { HabitsScreen } from './screens/HabitsScreen';
import { QuestsScreen } from './screens/QuestsScreen';
import { PlanScreen } from './screens/PlanScreen';
import { ScoreScreen } from './screens/ScoreScreen';
import { AnalyticsScreen } from './screens/AnalyticsScreen';
import { StoreScreen } from './screens/StoreScreen';
import { SocialScreen } from './screens/SocialScreen';
import { ProfileScreen } from './screens/ProfileScreen';

type Tab = 'today' | 'habits' | 'quests' | 'plan' | 'score' | 'analytics' | 'store' | 'social' | 'profile';

function EnsureProfile({ uid, children }: { uid: string; children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setReady(true);
      return;
    }
    ensureUserProfile(uid, user)
      .catch((err) => console.error('[EnsureProfile]', err))
      .finally(() => setReady(true));
  }, [uid]);

  if (!ready) return <LoadingScreen />;
  return <>{children}</>;
}

function MainApp({ uid }: { uid: string }) {
  const t = useT();
  const [tab, setTab] = useState<Tab>('today');

  const TABS: { id: Tab; icon: string; label: string }[] = [
    { id: 'today',     icon: '📅', label: t('nav.today') },
    { id: 'habits',    icon: '🎯', label: t('nav.habits') },
    { id: 'quests',    icon: '⚔️', label: t('nav.quests') },
    { id: 'plan',      icon: '📆', label: t('nav.plan') },
    { id: 'score',     icon: '📊', label: t('nav.score') },
    { id: 'analytics', icon: '📈', label: t('nav.analytics') },
    { id: 'store',     icon: '🛍️', label: t('nav.store') },
    { id: 'social',    icon: '🤝', label: t('nav.social') },
    { id: 'profile',   icon: '👤', label: t('nav.profile') },
  ];

  return (
    <>
      <div className="content">
        {tab === 'today'     && <TodayScreen     uid={uid} />}
        {tab === 'habits'    && <HabitsScreen    uid={uid} />}
        {tab === 'quests'    && <QuestsScreen    uid={uid} />}
        {tab === 'plan'      && <PlanScreen      uid={uid} />}
        {tab === 'score'     && <ScoreScreen     uid={uid} />}
        {tab === 'analytics' && <AnalyticsScreen uid={uid} />}
        {tab === 'store'     && <StoreScreen     uid={uid} />}
        {tab === 'social'    && <SocialScreen    uid={uid} />}
        {tab === 'profile'   && <ProfileScreen   uid={uid} />}
      </div>

      <nav className="tab-bar" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', display: 'flex', flexWrap: 'nowrap' }}>
        {TABS.map((tb) => (
          <div
            key={tb.id}
            className={`tab-item${tab === tb.id ? ' active' : ''}`}
            onClick={() => setTab(tb.id)}
            style={{ flexShrink: 0, minWidth: 56 }}
          >
            <span className="icon">{tb.icon}</span>
            <span className="label">{tb.label}</span>
          </div>
        ))}
      </nav>
    </>
  );
}

export default function App() {
  const auth = useAuth();

  useEffect(() => {
    applyTelegramTheme();
  }, []);

  if (!firebaseConfigured) {
    return (
      <div className="not-linked">
        <div className="not-linked-icon">⚙️</div>
        <h2 className="not-linked-title">Firebase not configured</h2>
        <p className="not-linked-desc">
          Copy <code>apps/webapp/.env.example</code> to <code>apps/webapp/.env.local</code> and fill in your Firebase web app credentials from the Firebase Console.
        </p>
      </div>
    );
  }

  if (auth.status === 'loading') return <LoadingScreen />;
  if (auth.status === 'browser') return <BrowserLoginScreen />;
  if (auth.status === 'not_linked') return <NotLinkedScreen />;
  if (auth.status === 'error') {
    return (
      <div className="not-linked">
        <div className="not-linked-icon">⚠️</div>
        <h2 className="not-linked-title">Something went wrong</h2>
        <p className="not-linked-desc">{auth.message}</p>
      </div>
    );
  }

  const uid = auth.user.uid;

  return (
    <EnsureProfile uid={uid}>
      <I18nProvider uid={uid}>
        <MainApp uid={uid} />
      </I18nProvider>
    </EnsureProfile>
  );
}
