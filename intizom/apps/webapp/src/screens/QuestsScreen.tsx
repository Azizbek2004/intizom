import { useMemo } from 'react';
import { useT, useLang } from '../i18n';
import { QUEST_TEMPLATES, WEEKLY_CHALLENGE, QuestContext, QuestTemplate } from '@intizom/shared-logic';
import { useTodayHabits, useTodayCompletions, useUserProfile } from '../hooks/useFirestoreData';

interface Props { uid: string }

function pad(n: number) { return n.toString().padStart(2, '0'); }
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function questText(q: QuestTemplate, lang: ReturnType<typeof useLang>, field: 'title' | 'desc'): string {
  if (lang === 'ru') return field === 'title' ? q.titleRu : q.descRu;
  if (lang === 'en') return field === 'title' ? q.titleEn : q.descEn;
  return field === 'title' ? q.titleUz : q.descUz;
}

export function QuestsScreen({ uid }: Props) {
  const t = useT();
  const lang = useLang();
  const profile = useUserProfile(uid);
  const habits = useTodayHabits(uid);
  const completions = useTodayCompletions(uid, todayKey());

  const ctx: QuestContext = useMemo(() => ({
    completedToday: completions as any[],
    habits: habits as any[],
    streak: profile?.stats?.currentStreak || 0,
    hour: new Date().getHours(),
    familyGroupId: null,
  }), [completions, habits, profile?.stats?.currentStreak]);

  const renderQuest = (q: typeof QUEST_TEMPLATES[number], weekly = false) => {
    const target = Math.max(1, q.targetFn(ctx));
    const progress = Math.min(target, q.progressFn(ctx));
    const done = progress >= target;
    const fillColor = done ? '#10b981' : weekly ? '#8b5cf6' : '#3b82f6';

    return (
      <div key={q.id} className="card quest-card" style={done ? { opacity: 0.65, borderColor: '#10b981' } : undefined}>
        <div className="quest-head">
          <span className="quest-title">{questText(q, lang, 'title')}{done ? ' ✓' : ''}</span>
          <span className="quest-reward">+{q.niyatReward} NP{q.barakaReward > 0 ? ` · +${q.barakaReward} 💎` : ''}</span>
        </div>
        <div className="quest-desc">{questText(q, lang, 'desc')}</div>
        <div className="quest-progress-row">
          <div className="progress-bar" style={{ flex: 1, marginBottom: 0 }}>
            <div className="progress-fill" style={{ width: `${(progress / target) * 100}%`, background: fillColor }} />
          </div>
          <span className="quest-progress-text">{progress}/{target}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="screen">
      <h2 className="screen-title">⚔️ {t('quests.title')}</h2>
      {QUEST_TEMPLATES.map((q) => renderQuest(q))}

      <h3 style={{ fontSize: 16, fontWeight: 600, margin: '20px 0 12px', color: 'var(--tg-hint)' }}>
        {t('quests.weekly').toUpperCase()}
      </h3>
      {renderQuest(WEEKLY_CHALLENGE, true)}

      <p style={{ fontSize: 12, color: 'var(--tg-hint)', marginTop: 16, textAlign: 'center' }}>
        {t('quests.rewardsNote')}
      </p>
    </div>
  );
}
