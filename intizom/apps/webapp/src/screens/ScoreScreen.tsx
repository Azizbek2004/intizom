import { useT } from '../i18n';
import { useUserProfile, useConsistencyLogs, useInventory } from '../hooks/useFirestoreData';
import { getRankFromNP, getNPToNextRank, getRankProgressPct } from '@intizom/shared-logic';

interface Props { uid: string }

export function ScoreScreen({ uid }: Props) {
  const t = useT();
  const profile = useUserProfile(uid);
  const logs = useConsistencyLogs(uid);
  const inv = useInventory(uid);

  const niyatPoints = profile?.economy?.niyatPoints || 0;
  const rank = getRankFromNP(niyatPoints);

  const now = new Date();
  const currentLog = logs.find(
    (l) => l.year === now.getFullYear() && l.month === now.getMonth() + 1
  );

  const score = currentLog ? Math.round(currentLog.score) : 0;
  const streak = profile?.stats?.currentStreak || 0;
  const best = profile?.stats?.bestStreak || 0;
  const total = profile?.stats?.totalCompleted || 0;

  const scoreColor = score >= 80 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444';

  // Last 6 months for mini chart
  const months = logs
    .slice(0, 6)
    .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month);

  return (
    <div className="screen">
      <h2 className="screen-title">📊 {t('score.title')}</h2>

      {/* Score circle */}
      <div className="score-circle" style={{ background: `linear-gradient(135deg, ${scoreColor}, ${scoreColor}cc)` }}>
        <div className="score-number">{score}%</div>
        <div className="score-label">{t('score.thisMonth')}</div>
      </div>

      {/* Stats */}
      <div className="card">
        <div className="stat-row">
          <span className="stat-label">{t('score.streak')}</span>
          <span className="stat-value">{streak} {t('score.days')}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">{t('score.bestStreak')}</span>
          <span className="stat-value">{best} {t('score.days')}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">{t('score.totalCompleted')}</span>
          <span className="stat-value">{total}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">{t('score.mercyTokens')}</span>
          <span className="stat-value">{inv?.mercyTokens ?? 0}</span>
        </div>
        <div className="stat-row" style={{ borderBottom: 'none' }}>
          <span className="stat-label">{t('score.shieldTokens')}</span>
          <span className="stat-value">{inv?.shieldTokens ?? 0}</span>
        </div>
      </div>

      {/* Gamification Stats */}
      <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, marginTop: 24, color: 'var(--tg-hint)' }}>
        {t('score.gamification')}
      </h3>
      <div className="card">
        <div className="stat-row">
          <span className="stat-label">{t('score.niyatPoints')}</span>
          <span className="stat-value">{profile?.economy?.niyatPoints ?? 0}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">{t('score.baraka')}</span>
          <span className="stat-value">{profile?.economy?.baraka ?? 0}</span>
        </div>
        <div className="stat-row" style={{ borderBottom: 'none' }}>
          <span className="stat-label">{t('score.rank')}</span>
          <span className="stat-value" style={{ color: rank.color }}>{rank.emoji} {rank.name}</span>
        </div>
        {getNPToNextRank(niyatPoints) > 0 && (
          <div style={{ marginTop: 8 }}>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${getRankProgressPct(niyatPoints)}%`, background: rank.color }} />
            </div>
            <div style={{ fontSize: 11, color: 'var(--tg-hint)', marginTop: 6, textAlign: 'right' }}>
              {getNPToNextRank(niyatPoints)} {t('score.npToNextRank')}
            </div>
          </div>
        )}
      </div>

      {/* Monthly mini-chart */}
      {months.length > 1 && (
        <>
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, color: 'var(--tg-hint)' }}>
            {t('score.monthlyHistory')}
          </h3>
          <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 100, justifyContent: 'center' }}>
            {months.map((log) => {
              const h = Math.max(12, (log.score / 100) * 72);
              const c = log.score >= 80 ? '#10b981' : log.score >= 50 ? '#f59e0b' : '#ef4444';
              return (
                <div key={`${log.year}-${log.month}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <div style={{ width: 28, height: h, background: c, borderRadius: 4, opacity: 0.85 }} />
                  <span style={{ fontSize: 10, color: 'var(--tg-hint)' }}>{log.month}/{String(log.year).slice(2)}</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
