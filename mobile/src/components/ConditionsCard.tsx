import { Text, View } from 'react-native';
import { useApp } from '../lib/app-context';
import { relationKey } from '../lib/i18n';
import { arrowRotation, compass, fixed } from '../lib/format';
import type { ScoredHour } from '../lib/types';
import { Reasons } from './Reasons';
import { Card, colors, Row, ScoreBadge, s } from './ui';

export function ConditionsCard({ now }: { now: ScoredHour }) {
  const { t, lang, wind } = useApp();
  const h = now.hour;
  const rel = now.windRelation !== 'none' ? ` · ${t(relationKey(now.windRelation))}` : '';
  const trend = now.pressureChange3h == null ? '' : ` (${now.pressureChange3h > 0 ? '+' : ''}${now.pressureChange3h.toFixed(1)}/3h)`;

  return (
    <Card title={t('now')} right={<ScoreBadge score={now.score} label={now.overLimit ? t('overLimit') : t(`score_${now.score}` as never)} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        {h.windFromDeg != null && (
          <Text accessibilityLabel={compass(h.windFromDeg, lang)} style={{ fontSize: 30, color: colors.sea, transform: [{ rotate: arrowRotation(h.windFromDeg) }] }}>
            ↑
          </Text>
        )}
        <View>
          <Text style={{ fontSize: 22, fontWeight: '700', color: colors.ink }}>{wind(h.windKmh)}</Text>
          <Text style={s.muted}>
            {compass(h.windFromDeg, lang)}{rel} · {t('gusts')} {wind(h.gustKmh)}
          </Text>
        </View>
      </View>
      <Row label={t('waves')} value={h.waveM == null ? t('noMarine') : `${fixed(h.waveM, 1, ' m')} · ${fixed(h.wavePeriodS, 0, ' s')} · ${compass(h.waveFromDeg, lang)}`} />
      <Row label={t('swell')} value={h.swellM == null ? '–' : `${fixed(h.swellM, 1, ' m')} · ${fixed(h.swellPeriodS, 0, ' s')}`} />
      <Row label={t('seaTemp')} value={fixed(h.seaTempC, 1, ' °C')} />
      <Row label={t('airTemp')} value={fixed(h.airTempC, 0, ' °C')} />
      <Row label={t('pressure')} value={`${fixed(h.pressureHpa, 0, ' hPa')}${trend}`} />
      <Row label={t('seaLevel')} value={fixed(h.seaLevelM, 2, ' m')} />
      <Row label={t('current')} value={h.currentKmh == null ? '–' : `${wind(h.currentKmh)} → ${compass(h.currentToDeg, lang)}`} />
      <View style={{ marginTop: 10 }}>
        <Reasons reasons={now.reasons} />
      </View>
    </Card>
  );
}
