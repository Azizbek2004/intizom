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

const MORE_TABS = new Set<Tab>(['plan', 'score', 'analytics', 'store', 'social']);

function MainApp({ uid }: { uid: string }) {
  const t = useT();
  const [tab, setTab] = useState<Tab>('today');
  const [moreOpen, setMoreOpen] = useState(false);

  const PRIMARY_TABS: { id: Tab; icon: string; label: string }[] = [
    { id: 'today',   icon: '📅', label: t('nav.today') },
    { id: 'habits',  icon: '🎯', label: t('nav.habits') },
    { id: 'quests',  icon: '⚔️', label: t('nav.quests') },
    { id: 'profile', icon: '👤', label: t('nav.profile') },
  ];

  const MORE_MENU_TABS: { id: Tab; icon: string; label: string }[] = [
    { id: 'plan',      icon: '📆', label: t('nav.plan') },
    { id: 'score',     icon: '📊', label: t('nav.score') },
    { id: 'analytics', icon: '📈', label: t('nav.analytics') },
    { id: 'store',     icon: '🛍️', label: t('nav.store') },
    { id: 'social',    icon: '🤝', label: t('nav.social') },
  ];

  const moreActive = MORE_TABS.has(tab);

  function selectTab(id: Tab) {
    setTab(id);
    setMoreOpen(false);
  }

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

      <nav className="tab-bar">
        {PRIMARY_TABS.map((tb) => (
          <div
            key={tb.id}
            className={`tab-item${tab === tb.id ? ' active' : ''}`}
            onClick={() => selectTab(tb.id)}
          >
            <span className="icon">{tb.icon}</span>
            <span className="label">{tb.label}</span>
          </div>
        ))}
        <div
          className={`tab-item${moreActive ? ' active' : ''}`}
          onClick={() => setMoreOpen(true)}
        >
          <span className="icon">⋯</span>
          <span className="label">{t('nav.more')}</span>
        </div>
      </nav>

      {moreOpen && (
        <div className="modal-overlay" onClick={() => setMoreOpen(false)}>
          <div className="modal-box more-menu" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">{t('nav.more')}</div>
            {MORE_MENU_TABS.map((tb) => (
              <button
                key={tb.id}
                type="button"
                className={`more-menu-item${tab === tb.id ? ' active' : ''}`}
                onClick={() => selectTab(tb.id)}
              >
                <span className="more-menu-icon">{tb.icon}</span>
                <span className="more-menu-label">{tb.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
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
