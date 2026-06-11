import { useState, useMemo } from 'react';
import { collection, addDoc, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useTodayHabits } from '../hooks/useFirestoreData';
import { useT } from '../i18n';
import { Habit, HabitCategory } from '@intizom/shared-types';

interface Props { uid: string }

const CATEGORIES: { id: HabitCategory; color: string }[] = [
  { id: 'spiritual', color: '#8b5cf6' },
  { id: 'health', color: '#10b981' },
  { id: 'learning', color: '#3b82f6' },
  { id: 'work', color: '#f59e0b' },
  { id: 'family', color: '#ec4899' },
];

const ICONS = ['star', 'book', 'pray', 'dumbbell', 'work', 'family', 'water', 'heart', 'moon', 'leaf'];
const WEEKDAYS = [
  { v: 1, l: 'Mon' }, { v: 2, l: 'Tue' }, { v: 3, l: 'Wed' }, { v: 4, l: 'Thu' },
  { v: 5, l: 'Fri' }, { v: 6, l: 'Sat' }, { v: 0, l: 'Sun' },
];

const emptyForm = {
  title: '', description: '', category: 'spiritual' as HabitCategory,
  icon: 'star', frequency: 'daily' as 'daily' | 'weekly', weeklyDays: [1, 2, 3, 4, 5] as number[],
};

export function HabitsScreen({ uid }: Props) {
  const t = useT();
  const habits = useTodayHabits(uid);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const byCategory = useMemo(() => {
    const groups: Record<string, Habit[]> = {};
    habits.forEach((h) => { (groups[h.category] ??= []).push(h); });
    return groups;
  }, [habits]);

  const resetForm = () => { setForm(emptyForm); setShowForm(false); setEditingId(null); };

  const openCreate = () => { setForm(emptyForm); setEditingId(null); setShowForm(true); };

  const openEdit = (h: Habit) => {
    setForm({
      title: h.title,
      description: h.description || '',
      category: h.category,
      icon: h.icon,
      frequency: h.schedule.frequency === 'weekly' ? 'weekly' : 'daily',
      weeklyDays: h.schedule.days || [1, 2, 3, 4, 5],
    });
    setEditingId(h.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.title.trim() || saving) return;
    if (form.frequency === 'weekly' && form.weeklyDays.length === 0) return;
    setSaving(true);
    try {
      const color = CATEGORIES.find((c) => c.id === form.category)?.color || '#10b981';
      const schedule: Habit['schedule'] = {
        frequency: form.frequency,
        timeOfDay: 'anytime',
        ...(form.frequency === 'weekly' ? { days: form.weeklyDays } : {}),
      };

      if (editingId) {
        await updateDoc(doc(db, 'habits', editingId), {
          title: form.title.trim(),
          description: form.description.trim(),
          category: form.category,
          icon: form.icon,
          color,
          schedule,
        });
      } else {
        const ref = collection(db, 'habits');
        const newHabit: Omit<Habit, 'id'> = {
          userId: uid,
          title: form.title.trim(),
          description: form.description.trim(),
          icon: form.icon,
          color,
          category: form.category,
          schedule,
          isActive: true,
          createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
        };
        const created = await addDoc(ref, newHabit);
        // Persist the generated id onto the doc (mobile expects habit.id === doc id)
        await updateDoc(created, { id: created.id });
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDeleteId) return;
    await deleteDoc(doc(db, 'habits', pendingDeleteId));
    setPendingDeleteId(null);
  };

  const toggleDay = (d: number) =>
    setForm((f) => ({
      ...f,
      weeklyDays: f.weeklyDays.includes(d) ? f.weeklyDays.filter((x) => x !== d) : [...f.weeklyDays, d],
    }));

  return (
    <div className="screen">
      <h2 className="screen-title">🎯 {t('habits.title')}</h2>

      {showForm ? (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            className="input"
            placeholder={t('habits.titlePlaceholder')}
            value={form.title}
            maxLength={100}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <input
            className="input"
            placeholder={t('habits.descPlaceholder')}
            value={form.description}
            maxLength={500}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div className="field-label">{t('habits.category')}</div>
          <div className="chip-row">
            {CATEGORIES.map((c) => (
              <span
                key={c.id}
                className={`chip${form.category === c.id ? ' chip-active' : ''}`}
                style={form.category === c.id ? { background: c.color, borderColor: c.color } : undefined}
                onClick={() => setForm({ ...form, category: c.id })}
              >
                {t(`habits.${c.id}`)}
              </span>
            ))}
          </div>

          <div className="field-label">{t('habits.icon')}</div>
          <div className="chip-row">
            {ICONS.map((i) => (
              <span
                key={i}
                className={`chip${form.icon === i ? ' chip-active' : ''}`}
                onClick={() => setForm({ ...form, icon: i })}
              >
                {getEmoji(i)}
              </span>
            ))}
          </div>

          <div className="field-label">{t('habits.frequency')}</div>
          <div className="chip-row">
            <span
              className={`chip${form.frequency === 'daily' ? ' chip-active' : ''}`}
              onClick={() => setForm({ ...form, frequency: 'daily' })}
            >{t('habits.daily')}</span>
            <span
              className={`chip${form.frequency === 'weekly' ? ' chip-active' : ''}`}
              onClick={() => setForm({ ...form, frequency: 'weekly' })}
            >{t('habits.weekly')}</span>
          </div>

          {form.frequency === 'weekly' && (
            <div className="chip-row">
              {WEEKDAYS.map((d) => (
                <span
                  key={d.v}
                  className={`chip${form.weeklyDays.includes(d.v) ? ' chip-active' : ''}`}
                  onClick={() => toggleDay(d.v)}
                >{d.l}</span>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <button className="btn btn-primary" style={{ flex: 1, opacity: saving ? 0.6 : 1 }} disabled={saving} onClick={handleSave}>
              {editingId ? t('habits.save') : t('habits.create')}
            </button>
            <button className="btn btn-secondary" style={{ flex: 1 }} onClick={resetForm}>{t('habits.cancel')}</button>
          </div>
        </div>
      ) : (
        <button className="btn btn-primary" style={{ marginBottom: 16 }} onClick={openCreate}>{t('habits.add')}</button>
      )}

      {habits.length === 0 && !showForm ? (
        <div className="empty-state"><div className="empty-icon">🎯</div><p>{t('habits.noHabits')}</p></div>
      ) : (
        CATEGORIES.filter((c) => byCategory[c.id]?.length).map((c) => (
          <div key={c.id} style={{ marginBottom: 16 }}>
            <div className="field-label" style={{ color: c.color }}>{t(`habits.${c.id}`).toUpperCase()}</div>
            <div className="card">
              {byCategory[c.id].map((h) => (
                <div key={h.id} className="habit-row">
                  <span className="habit-icon">{getEmoji(h.icon)}</span>
                  <div className="habit-info">
                    <div className="habit-title">{h.title}</div>
                    <div className="habit-time">{h.schedule.frequency === 'weekly' ? t('habits.weekly') : t('habits.daily')}</div>
                  </div>
                  <button className="icon-btn" onClick={() => openEdit(h)}>✏️</button>
                  <button className="icon-btn" style={{ color: '#ef4444' }} onClick={() => setPendingDeleteId(h.id)}>🗑️</button>
                </div>
              ))}
            </div>
          </div>
        ))
      )}

      {pendingDeleteId && (
        <div style={{ position: 'fixed', bottom: 80, left: 16, right: 16, background: 'var(--tg-bg, #1c1c1e)', border: '1px solid #ef4444', borderRadius: 12, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 100 }}>
          <span style={{ color: 'var(--tg-text)', fontSize: 14 }}>{t('habits.deleteConfirm')}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary" style={{ padding: '6px 12px' }} onClick={() => setPendingDeleteId(null)}>{t('common.cancel')}</button>
            <button className="btn btn-primary" style={{ padding: '6px 12px', background: '#ef4444' }} onClick={handleDelete}>{t('common.delete')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function getEmoji(icon: string): string {
  const map: Record<string, string> = {
    book: '📚', dumbbell: '💪', pray: '🤲', work: '💼', family: '👨‍👩‍👧',
    water: '💧', heart: '❤️', star: '⭐', moon: '🌙', sun: '☀️', fire: '🔥', leaf: '🌿',
  };
  return map[icon] || '✦';
}
