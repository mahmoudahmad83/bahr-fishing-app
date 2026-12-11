import { useApp } from '../lib/app-context';
import { timeOf } from '../lib/format';
import { sunMoon } from '../lib/sunmoon';
import { Card, Row } from './ui';

export function SunMoonCard({ lat, lon }: { lat: number; lon: number }) {
  const { t, lang } = useApp();
  const sm = sunMoon(new Date(), lat, lon);
  const time = (d: Date | null) => (d && !isNaN(d.getTime()) ? timeOf(d, lang) : '–');
  return (
    <Card title={t('sunMoon')}>
      <Row label={t('sunrise')} value={time(sm.sunrise)} />
      <Row label={t('sunset')} value={time(sm.sunset)} />
      <Row label={t('moonPhase')} value={`${t(sm.phaseKey)} · ${Math.round(sm.moonFraction * 100)}%`} />
      <Row label={t('moonrise')} value={time(sm.moonrise)} />
      <Row label={t('moonset')} value={time(sm.moonset)} />
    </Card>
  );
}
