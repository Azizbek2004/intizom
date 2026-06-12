import { usePrayer, PrayerName } from '../hooks/usePrayer';
import { useT } from '../i18n';

interface Props {
  cityKey?: string | null;
  school?: 'hanafi' | 'shafi';
}

function fmt(d: Date) {
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

export function PrayerCard({ cityKey, school = 'hanafi' }: Props) {
  const t = useT();
  const { times, nextPrayer, countdown } = usePrayer(cityKey, school);
  if (!times) return null;

  const order: PrayerName[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const label = (name: PrayerName) => t(`prayer.${name}`);

  return (
    <div className="card prayer-card">
      <div className="prayer-header">
        <span className="prayer-next-label">🕌 {t('prayer.next')}: {nextPrayer ? label(nextPrayer) : '—'}</span>
        <span className="prayer-countdown">{countdown}</span>
      </div>
      <div className="prayer-grid">
        {order.map((name) => (
          <div key={name} className={`prayer-cell${name === nextPrayer ? ' prayer-cell-next' : ''}`}>
            <span className="prayer-name">{label(name)}</span>
            <span className="prayer-time">{fmt(times[name])}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
