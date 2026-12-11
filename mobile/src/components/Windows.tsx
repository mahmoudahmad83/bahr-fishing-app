import { Text, View } from 'react-native';
import { useApp } from '../lib/app-context';
import { cairoDate, dayOf, rangeOf, scoreColor, timeOf } from '../lib/format';
import type { Key } from '../lib/i18n';
import type { DayOutlook } from '../lib/types';
import { FishRating } from './Fish';
import { Reasons } from './Reasons';
import { Card, colors, s } from './ui';

/** Best fishing windows for today and the next 3 days, each rated in fish. */
export function Windows({ days }: { days: DayOutlook[] }) {
  const { t, lang } = useApp();
  const today = cairoDate(new Date());
  const tomorrow = cairoDate(new Date(Date.now() + 86_400_000));

  return (
    <Card title={t('bestTimes')}>
      <View style={{ gap: 18 }}>
        {days.map((d) => {
          const label = d.date === today ? t('today') : d.date === tomorrow ? t('tomorrow') : dayOf(d.date + 'T12:00:00Z', lang);
          return (
            <View key={d.date} style={{ gap: 8 }}>
              <Text style={{ fontWeight: '800', color: colors.ink, fontSize: 15 }}>{label}</Text>
              {d.windows.length === 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.sand, borderRadius: 14, padding: 12, gap: 8 }}>
                  <View style={{ flexShrink: 1 }}>
                    <Text style={{ color: colors.ink, fontWeight: '700' }}>{t('noWindowShort')}</Text>
                    <Text style={s.small}>{t('bestToday')} {d.bestHour ? t('at', { time: timeOf(d.bestHour, lang) }) : ''}</Text>
                  </View>
                  <FishRating score={d.bestScore} size={13} />
                </View>
              ) : (
                d.windows.map((w) => (
                  <View key={w.start} style={{ backgroundColor: colors.sand, borderRadius: 14, padding: 12, gap: 8, borderStartWidth: 4, borderStartColor: scoreColor(w.score) }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Text style={{ fontWeight: '800', color: colors.ink, fontSize: 18 }}>{rangeOf(w.start, w.end, lang) ?? t('allDay')}</Text>
                      <FishRating score={w.score} size={14} />
                    </View>
                    <Text style={{ color: scoreColor(w.score), fontWeight: '800' }}>{t(`score_${w.score}` as Key)}</Text>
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
