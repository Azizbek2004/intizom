import { useState, useMemo } from 'react';
import { useT } from '../i18n';
import { useEvents, createEvent, updateEvent, deleteEvent } from '../hooks/useFirestoreData';
import { PlanEvent } from '@intizom/shared-types';

interface Props { uid: string }

function todayIso() { return new Date().toISOString().slice(0, 10); }

const emptyForm = { title: '', description: '', date: todayIso(), time: '12:00', isAllDay: false };

export function PlanScreen({ uid }: Props) {
  const t = useT();
  const events = useEvents(uid);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const grouped = useMemo(() => {
    const g: Record<string, PlanEvent[]> = {};
    events.forEach((e) => { (g[e.date] ??= []).push(e); });
    return g;
  }, [events]);
  const sortedDates = useMemo(() => Object.keys(grouped).sort(), [grouped]);

  const reset = () => { setForm(emptyForm); setShowForm(false); setEditingId(null); };

  const openEdit = (e: PlanEvent) => {
    setForm({ title: e.title, description: e.description || '', date: e.date, time: e.time || '12:00', isAllDay: e.isAllDay });
    setEditingId(e.id);
    setShowForm(true);
  };

  const save = async () => {
    if (!form.title.trim() || !form.date || saving) return;
    setSaving(true);
    try {
      if (editingId) {
        await updateEvent(editingId, {
          title: form.title.trim(), description: form.description.trim(),
          date: form.date, time: form.isAllDay ? '' : form.time, isAllDay: form.isAllDay,
        });
      } else {
        await createEvent(uid, { ...form, title: form.title.trim(), description: form.description.trim() });
      }
      reset();
    } finally { setSaving(false); }
  };

  const remove = async (id: string) => { if (window.confirm(t('plan.deleteConfirm'))) await deleteEvent(id); };

  return (
    <div className="screen">
      <h2 className="screen-title">📆 {t('plan.title')}</h2>

      {showForm ? (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input className="input" placeholder={t('plan.titlePlaceholder')} value={form.title} maxLength={100} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className="input" placeholder={t('plan.descPlaceholder')} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
            <input type="checkbox" checked={form.isAllDay} onChange={(e) => setForm({ ...form, isAllDay: e.target.checked })} />
            {t('plan.allDay')}
          </label>
          {!form.isAllDay && (
            <input className="input" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" style={{ flex: 1, opacity: saving ? 0.6 : 1 }} disabled={saving} onClick={save}>
              {editingId ? t('plan.save') : t('plan.create')}
            </button>
            <button className="btn btn-secondary" style={{ flex: 1 }} onClick={reset}>{t('plan.cancel')}</button>
          </div>
        </div>
      ) : (
        <button className="btn btn-primary" style={{ marginBottom: 16 }} onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(true); }}>
          {t('plan.add')}
        </button>
      )}

      {sortedDates.length === 0 && !showForm ? (
        <div className="empty-state"><div className="empty-icon">📆</div><p>{t('plan.noEvents')}</p></div>
      ) : (
        sortedDates.map((date) => (
          <div key={date} style={{ marginBottom: 16 }}>
            <div className="field-label" style={{ color: 'var(--accent)' }}>{date}</div>
            <div className="card">
              {grouped[date].map((e) => (
                <div key={e.id} className="habit-row">
                  <div className="habit-info" onClick={() => openEdit(e)} style={{ cursor: 'pointer' }}>
                    <div className="habit-title">{e.title}</div>
                    <div className="habit-time">{e.isAllDay ? t('plan.allDay') : e.time}{e.description ? ` · ${e.description}` : ''}</div>
                  </div>
                  <button className="icon-btn" style={{ color: '#ef4444' }} onClick={() => remove(e.id)}>🗑️</button>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
