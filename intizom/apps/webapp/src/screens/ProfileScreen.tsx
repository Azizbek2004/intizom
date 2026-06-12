import { useState, useMemo } from 'react';
import { UZBEKISTAN_CITIES } from '@intizom/prayer-utils';
import { getRankFromNP } from '@intizom/shared-logic';
import {
  useUserProfile, usePendingOrders,
  updateUserProfile, setSickMode, setVacationMode, clearSpecialModes,
} from '../hooks/useFirestoreData';
import { WebApp } from '../lib/telegram';
import { useT } from '../i18n';

interface Props { uid: string }

const LANGUAGES: { id: 'uz' | 'ru' | 'en'; label: string }[] = [
  { id: 'uz', label: "O'zbekcha" },
  { id: 'ru', label: 'Русский' },
  { id: 'en', label: 'English' },
];

const WEEKDAYS = [
  { v: 1, l: 'Mon' }, { v: 2, l: 'Tue' }, { v: 3, l: 'Wed' }, { v: 4, l: 'Thu' },
  { v: 5, l: 'Fri' }, { v: 6, l: 'Sat' }, { v: 0, l: 'Sun' },
];

export function ProfileScreen({ uid }: Props) {
  const t = useT();
  const profile = useUserProfile(uid);
  const orders = usePendingOrders(uid);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const cityKeys = useMemo(() => Object.keys(UZBEKISTAN_CITIES), []);

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2000); };

  const save = async (partial: Parameters<typeof updateUserProfile>[1]) => {
    if (busy) return;
    setBusy(true);
    try { await updateUserProfile(uid, partial); showToast(`✅ ${t('common.save')}`); }
    catch { showToast(`⚠️ ${t('common.failed')}`); }
    finally { setBusy(false); }
  };

  if (!profile) return <div className="screen"><div className="empty-state"><div className="spinner" /></div></div>;

  const restDays = profile.restDays || [];
  const nowSec = Math.floor(Date.now() / 1000);
  const sickActive = !!profile.sickModeUntil && profile.sickModeUntil.seconds > nowSec;
  const vacationActive =
    !!profile.vacationMode &&
    profile.vacationMode.start.seconds <= nowSec &&
    profile.vacationMode.end.seconds >= nowSec;
  const subActive =
    profile.subscriptionStatus === 'active' &&
    (!profile.subscriptionExpiresAt || profile.subscriptionExpiresAt.seconds > nowSec);
  const rank = getRankFromNP(profile.economy?.niyatPoints || 0);

  const toggleRestDay = (d: number) => {
    const next = restDays.includes(d) ? restDays.filter((x) => x !== d) : [...restDays, d];
    save({ restDays: next });
  };

  const handleSick = async (days: number) => { setBusy(true); try { await setSickMode(uid, days); showToast(`❄️ ${t('profile.sickModeOn')}`); } finally { setBusy(false); } };
  const handleVacation = async () => {
    const start = Date.now();
    const end = start + 7 * 86_400_000;
    setBusy(true);
    try { await setVacationMode(uid, start, end); showToast(`✈️ ${t('profile.vacationModeOn')}`); } finally { setBusy(false); }
  };
  const handleClearModes = async () => { setBusy(true); try { await clearSpecialModes(uid); showToast(`✅ ${t('profile.imBack')}`); } finally { setBusy(false); } };

  return (
    <div className="screen">
      <h2 className="screen-title">👤 {t('profile.title')}</h2>

      {/* Identity / rank */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ fontSize: 36 }}>{rank.emoji}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 18 }}>{profile.name}</div>
          <div style={{ fontSize: 13, color: rank.color }}>{rank.name} · {profile.economy?.niyatPoints ?? 0} NP</div>
        </div>
      </div>

      {/* Language */}
      <div className="field-label" style={{ marginTop: 8 }}>{t('profile.language')}</div>
      <div className="chip-row">
        {LANGUAGES.map((l) => (
          <span key={l.id} className={`chip${profile.language === l.id ? ' chip-active' : ''}`} onClick={() => save({ language: l.id })}>{l.label}</span>
        ))}
      </div>

      {/* Prayer school */}
      <div className="field-label" style={{ marginTop: 16 }}>{t('profile.school')}</div>
      <div className="chip-row">
        {(['hanafi', 'shafi'] as const).map((s) => (
          <span key={s} className={`chip${profile.prayerSchool === s ? ' chip-active' : ''}`} onClick={() => save({ prayerSchool: s })}>
            {s === 'hanafi' ? t('profile.hanafi') : t('profile.shafi')}
          </span>
        ))}
      </div>

      {/* City */}
      <div className="field-label" style={{ marginTop: 16 }}>{t('profile.city')}</div>
      <select
        className="input"
        value={profile.city || 'tashkent'}
        onChange={(e) => save({ city: e.target.value })}
      >
        {cityKeys.map((k) => (
          <option key={k} value={k}>{UZBEKISTAN_CITIES[k].name}</option>
        ))}
      </select>

      {/* Rest days */}
      <div className="field-label" style={{ marginTop: 16 }}>{t('profile.restDays')}</div>
      <div className="chip-row">
        {WEEKDAYS.map((d) => (
          <span key={d.v} className={`chip${restDays.includes(d.v) ? ' chip-active' : ''}`} onClick={() => toggleRestDay(d.v)}>{d.l}</span>
        ))}
      </div>

      {/* Special modes */}
      <div className="field-label" style={{ marginTop: 16 }}>{t('profile.specialModes')}</div>
      <div className="card">
        {sickActive || vacationActive ? (
          <>
            <p style={{ color: '#60a5fa', fontSize: 13, marginBottom: 12 }}>
              {t('profile.sickActive', { mode: sickActive ? t('profile.sickLabel') : t('profile.vacationLabel') })}
            </p>
            <button className="btn btn-secondary" onClick={handleClearModes} disabled={busy}>{t('profile.imBack')}</button>
          </>
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary" style={{ flex: 1, minWidth: 90 }} onClick={() => handleSick(3)} disabled={busy}>{t('profile.sick3d')}</button>
            <button className="btn btn-secondary" style={{ flex: 1, minWidth: 90 }} onClick={() => handleSick(7)} disabled={busy}>{t('profile.sick7d')}</button>
            <button className="btn btn-secondary" style={{ flex: 1, minWidth: 90 }} onClick={handleVacation} disabled={busy}>{t('profile.vacation7d')}</button>
          </div>
        )}
      </div>

      {/* Status */}
      <div className="field-label" style={{ marginTop: 16 }}>{t('profile.account')}</div>
      <div className="card">
        <div className="stat-row">
          <span className="stat-label">{t('profile.telegram')}</span>
          <span className="stat-value" style={{ color: profile.telegramId ? '#10b981' : 'var(--tg-hint)' }}>
            {profile.telegramId ? t('profile.linked') : t('profile.notLinked')}
          </span>
        </div>
        <div className="stat-row" style={{ borderBottom: orders.length ? undefined : 'none' }}>
          <span className="stat-label">{t('profile.subscription')}</span>
          <span className="stat-value" style={{ color: subActive ? '#10b981' : 'var(--tg-hint)' }}>
            {subActive ? t('profile.active') : t('profile.free')}
          </span>
        </div>
      </div>

      {/* Order history */}
      {orders.length > 0 && (
        <>
          <div className="field-label" style={{ marginTop: 16 }}>{t('profile.orderHistory')}</div>
          <div className="card">
            {orders.map((o) => (
              <div key={o.orderId} className="stat-row">
                <span className="stat-label">{o.title}</span>
                <span className="stat-value" style={{ color: o.status === 'fulfilled' ? '#10b981' : o.status === 'cancelled' ? '#ef4444' : '#f59e0b', fontSize: 12 }}>
                  {o.status}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      <button className="btn btn-secondary" style={{ marginTop: 24 }} onClick={() => WebApp?.close()}>{t('profile.close')}</button>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
