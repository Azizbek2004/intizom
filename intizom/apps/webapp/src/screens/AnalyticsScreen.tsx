import { useMemo } from 'react';
import { useT } from '../i18n';
import { useAllCompletions, useTodayHabits, useConsistencyLogs, useInventory } from '../hooks/useFirestoreData';
import { HabitCategory } from '@intizom/shared-types';

interface Props { uid: string }

function pad(n: number) { return n.toString().padStart(2, '0'); }
function dateStr(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

const CATEGORY_COLORS: Record<HabitCategory, string> = {
  spiritual: '#8b5cf6', health: '#10b981', learning: '#3b82f6', work: '#f59e0b', family: '#ec4899',
};
const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function AnalyticsScreen({ uid }: Props) {
  const t = useT();
  const completions = useAllCompletions(uid);
  const habits = useTodayHabits(uid); // all active habits
  const logs = useConsistencyLogs(uid);
  const inv = useInventory(uid);
  const hasExportPack = (inv?.unlockedFeatures || []).includes('export_pack');

  // ── 90-day heatmap data ──────────────────────────────────────────────────────
  const heatmapData = useMemo(() => {
    const countByDate: Record<string, number> = {};
    completions.forEach((c) => {
      if (c.status === 'completed') countByDate[c.date] = (countByDate[c.date] || 0) + 1;
    });
    const now = new Date();
    const cells: { date: string; count: number }[] = [];
    for (let i = 90; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = dateStr(d);
      cells.push({ date: key, count: countByDate[key] || 0 });
    }
    return cells;
  }, [completions]);

  // ── Category breakdown ───────────────────────────────────────────────────────
  const categoryData = useMemo(() => {
    const cats: HabitCategory[] = ['spiritual', 'health', 'learning', 'work', 'family'];
    const habitsByCategory: Record<string, Set<string>> = {};
    habits.forEach((h) => { (habitsByCategory[h.category] ??= new Set()).add(h.id); });

    const completedByCategory: Record<string, number> = {};
    completions.forEach((c) => {
      if (c.status !== 'completed' && c.status !== 'forgiven') return;
      const cat = habits.find((h) => h.id === c.habitId)?.category;
      if (cat) completedByCategory[cat] = (completedByCategory[cat] || 0) + 1;
    });

    return cats.map((cat) => ({
      cat,
      total: completions.filter((c) => habits.find((h) => h.id === c.habitId && h.category === cat)).length,
      completed: completedByCategory[cat] || 0,
      color: CATEGORY_COLORS[cat],
    }));
  }, [completions, habits]);

  // ── Last 6 months score ──────────────────────────────────────────────────────
  const monthlyBars = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const log = logs.find((l) => l.year === d.getFullYear() && l.month === d.getMonth() + 1);
      return { label: MONTH_NAMES[d.getMonth()], score: log ? Math.round(log.score) : 0 };
    });
  }, [logs]);

  // ── CSV export ───────────────────────────────────────────────────────────────
  const exportCSV = () => {
    const habitMap = new Map(habits.map((h) => [h.id, h]));
    const rows = [['Date', 'Habit', 'Category', 'Status', 'Source']];
    completions
      .sort((a, b) => b.date.localeCompare(a.date))
      .forEach((c) => {
        const h = habitMap.get(c.habitId);
        rows.push([c.date, h?.title || 'Deleted', h?.category || '', c.status, c.source]);
      });
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `intizom_habits_${dateStr(new Date())}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    if (!hasExportPack) return;
    window.print();
  };

  const maxScore = Math.max(...monthlyBars.map((b) => b.score), 1);
  const maxCatTotal = Math.max(...categoryData.map((c) => c.total), 1);

  return (
    <div className="screen">
      <h2 className="screen-title">📈 {t('analytics.title')}</h2>

      {completions.length === 0 ? (
        <div className="empty-state"><div className="empty-icon">📊</div><p>{t('analytics.noData')}</p></div>
      ) : (
        <>
          {/* 90-day heatmap */}
          <div className="section-label">{t('analytics.heatmap')}</div>
          <div className="card heatmap-card">
            <div className="heatmap-grid">
              {heatmapData.map(({ date, count }) => (
                <div
                  key={date}
                  className="heatmap-cell"
                  title={`${date}: ${count}`}
                  style={{ background: cellColor(count) }}
                />
              ))}
            </div>
            <div className="heatmap-legend">
              <span style={{ fontSize: 11, color: 'var(--tg-hint)' }}>Less</span>
              {[0,1,3,5,8].map((n) => (
                <div key={n} className="heatmap-cell" style={{ background: cellColor(n), margin: 0 }} />
              ))}
              <span style={{ fontSize: 11, color: 'var(--tg-hint)' }}>More</span>
            </div>
          </div>

          {/* Monthly score bars */}
          <div className="section-label">{t('analytics.monthly')}</div>
          <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 100, justifyContent: 'space-around' }}>
            {monthlyBars.map(({ label, score }) => {
              const h = Math.max(8, (score / maxScore) * 72);
              const c = score >= 80 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444';
              return (
                <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: 10, color: 'var(--tg-hint)' }}>{score}%</span>
                  <div style={{ width: 32, height: h, background: c, borderRadius: 4 }} />
                  <span style={{ fontSize: 10, color: 'var(--tg-hint)' }}>{label}</span>
                </div>
              );
            })}
          </div>

          {/* Category breakdown */}
          <div className="section-label">{t('analytics.categories')}</div>
          <div className="card">
            {categoryData.map(({ cat, completed, total, color }) => (
              <div key={cat} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                  <span style={{ color }}>{t(`analytics.${cat}`)}</span>
                  <span style={{ color: 'var(--tg-hint)' }}>{completed}/{total}</span>
                </div>
                <div className="progress-bar" style={{ marginBottom: 0 }}>
                  <div className="progress-fill" style={{ width: `${total > 0 ? (completed / maxCatTotal) * 100 : 0}%`, background: color }} />
                </div>
              </div>
            ))}
          </div>

          {/* Export */}
          <div className="section-label">{t('analytics.export')}</div>
          <div className="card">
            <div style={{ display: 'flex', gap: 8, flexDirection: 'column' }}>
              <button className="btn btn-primary" onClick={exportCSV}>
                ⬇ {t('analytics.exportCsv')}
              </button>
              <div style={{ fontSize: 12, color: 'var(--tg-hint)' }}>{t('analytics.exportCsvDesc')}</div>
              <button
                className="btn btn-secondary"
                onClick={exportPDF}
                disabled={!hasExportPack}
                style={{ opacity: hasExportPack ? 1 : 0.5, marginTop: 8 }}
              >
                🖨 {t('analytics.exportPdf')}
              </button>
              <div style={{ fontSize: 12, color: 'var(--tg-hint)' }}>{t('analytics.exportPdfDesc')}</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function cellColor(count: number): string {
  if (count === 0) return 'var(--tg-bg)';
  if (count <= 2) return '#bbf7d0';
  if (count <= 4) return '#4ade80';
  if (count <= 7) return '#16a34a';
  return '#14532d';
}
