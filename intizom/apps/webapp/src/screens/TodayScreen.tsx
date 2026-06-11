import { useState, useMemo } from 'react';
import { useT } from '../i18n';
import { useTodayHabits, useTodayCompletions, setCompletionStatus, useUserProfile } from '../hooks/useFirestoreData';
import { isHabitDueToday, getTimeSlot } from '../utils/scheduleResolver';
import { PrayerCard } from '../components/PrayerCard';
import { Habit } from '@intizom/shared-types';

interface Props { uid: string }

function pad(n: number) { return n.toString().padStart(2, '0'); }
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function TodayScreen({ uid }: Props) {
  const t = useT();
  const profile = useUserProfile(uid);
  const allHabits = useTodayHabits(uid);
  const dateStr = todayKey();
  const completions = useTodayCompletions(uid, dateStr);
  const [updating, setUpdating] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const restDays = profile?.restDays || [];
  const dueHabits = useMemo(
    () => allHabits.filter((h) => isHabitDueToday(h, new Date(), restDays)),
    [allHabits, restDays]
  );
  const completionMap = useMemo(
    () => new Map(completions.map((c) => [c.habitId, c.status])),
    [completions]
  );

  const completedCount = dueHabits.filter((h) => {
    const s = completionMap.get(h.id);
    return s === 'completed' || s === 'forgiven';
  }).length;
  const pct = dueHabits.length > 0 ? completedCount / dueHabits.length : 0;

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 2000); };

  const toggle = async (habit: Habit) => {
    if (updating || !profile) return;
    setUpdating(habit.id);
    const current = completionMap.get(habit.id);
    const next = current === 'completed' ? null : 'completed';
    try {
      await setCompletionStatus(profile, habit, dateStr, next);
      showToast(next === 'completed' ? `✅ ${habit.title}` : t('today.unmarked'));
    } catch { showToast(`⚠️ ${t('today.updateFailed')}`); }
    finally { setUpdating(null); }
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const sickActive = !!profile?.sickModeUntil && profile.sickModeUntil.seconds > nowSec;
  const vacationActive = !!profile?.vacationMode
    && profile.vacationMode.start.seconds <= nowSec
    && profile.vacationMode.end.seconds >= nowSec;

  const formattedDate = new Date().toLocaleDateString(
    profile?.language === 'ru' ? 'ru-RU' : 'uz-UZ',
    { weekday: 'long', month: 'short', day: 'numeric' }
  );

  return (
    <div className="screen">
      <div className="date-header">
        <div>
          <div className="date-text">{formattedDate}</div>
          <div className="greeting">
            {profile?.name ? t('today.greeting', { name: profile.name }) : t('today.greetingDefault')}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 22, fontWeight: 'bold', color: '#10b981' }}>{completedCount}/{dueHabits.length}</div>
          <div style={{ fontSize: 11, color: 'var(--tg-hint)' }}>{t('today.completed')}</div>
        </div>
      </div>

      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${pct * 100}%` }} />
      </div>

      {(sickActive || vacationActive) && (
        <div className="mode-banner">{sickActive ? t('today.sickActive') : t('today.vacationActive')}</div>
      )}

      <PrayerCard cityKey={profile?.city} school={profile?.prayerSchool} />

      {dueHabits.length === 0 ? (
        <div className="empty-state"><div className="empty-icon">🌙</div><p>{t('today.noHabits')}</p></div>
      ) : (
        <div className="card">
          {dueHabits.map((habit) => {
            const status = completionMap.get(habit.id);
            const done = status === 'completed' || status === 'forgiven';
            const loading = updating === habit.id;
            return (
              <div key={habit.id} className="habit-row">
                <div className="habit-icon">{getEmoji(habit.icon)}</div>
                <div className="habit-info">
                  <div className="habit-title" style={{ textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.5 : 1 }}>
                    {habit.title}
                  </div>
                  <div className="habit-time">{getSlotLabel(habit, t)}</div>
                </div>
                {status && status !== 'completed' && (
                  <span style={{ fontSize: 11, color: statusColor(status), marginRight: 8 }}>{statusLabel(status)}</span>
                )}
                <div className={`habit-check${done ? ' checked' : ''}`} onClick={() => !loading && toggle(habit)} style={{ opacity: loading ? 0.5 : 1 }}>
                  {done && <span style={{ color: '#fff', fontSize: 16 }}>✓</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function getEmoji(icon: string): string {
  const m: Record<string, string> = {
    book: '📚', dumbbell: '💪', pray: '🤲', work: '💼', family: '👨‍👩‍👧',
    water: '💧', heart: '❤️', star: '⭐', moon: '🌙', sun: '☀️', fire: '🔥', leaf: '🌿',
  };
  return m[icon] || '✦';
}

function getSlotLabel(habit: Habit, t: (k: string) => string): string {
  const slot = getTimeSlot(habit);
  if (slot.startsWith('🕌')) return t('today.prayerAnchored');
  if (slot.startsWith('🌅')) return t('today.morning');
  if (slot.startsWith('☀️')) return t('today.afternoon');
  if (slot.startsWith('🌙')) return t('today.evening');
  if (slot.includes(':')) return slot; // exact time — keep as is
  return t('today.anytime');
}

function statusLabel(s: string): string {
  return { skipped: '⏭', missed: '✗', forgiven: '✨' }[s] || s;
}
function statusColor(s: string): string {
  return { skipped: '#f59e0b', missed: '#ef4444', forgiven: '#8b5cf6' }[s] || 'var(--tg-hint)';
}
