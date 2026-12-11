import { Text, View } from 'react-native';
import { useApp } from '../lib/app-context';
import { cairoDate, dayOf, timeOf } from '../lib/format';
import type { DayOutlook } from '../lib/types';
import { Reasons } from './Reasons';
import { Card, colors, ScoreBadge, s } from './ui';

/** Best fishing windows for today and the next 3 days. */
export function Windows({ days }: { days: DayOutlook[] }) {
  const { t, lang } = useApp();
  const today = cairoDate(new Date());
  const tomorrow = cairoDate(new Date(Date.now() + 86_400_000));

  return (
    <Card title={t('fishingWindows')}>
      <View style={{ gap: 14 }}>
        {days.map((d) => {
          const label = d.date === today ? t('today') : d.date === tomorrow ? t('tomorrow') : dayOf(d.date + 'T12:00:00Z', lang);
          return (
            <View key={d.date} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontWeight: '700', color: colors.ink }}>{label}</Text>
                <ScoreBadge score={d.bestScore} size="sm" />
              </View>
              {d.windows.length === 0 ? (
                <Text style={s.muted}>
                  {t('noWindow', { score: d.bestScore, time: d.bestHour ? timeOf(d.bestHour, lang) : '–' })}
                </Text>
              ) : (
                d.windows.map((w) => (
                  <View key={w.start} style={{ backgroundColor: colors.sand, borderRadius: 8, padding: 8, gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontWeight: '600', color: colors.ink }}>
                        {timeOf(w.start, lang)} – {timeOf(w.end, lang)}
                      </Text>
                      <Text style={{ color: colors.ink }}>{t(`score_${w.score}` as never)} · {t('scoreOf', { score: w.score })}</Text>
                    </View>
                    <Reasons reasons={w.reasons.filter((r) => r.kind !== 'info')} />
                  </View>
                ))
              )}
            </View>
          );
        })}
      </View>
    </Card>
  );
}
