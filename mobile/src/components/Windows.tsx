import { Text, View } from 'react-native';
import { useApp } from '../lib/app-context';
import { cairoDate, dayOf, rangeOf, scoreColor, timeOf } from '../lib/format';
import type { Key } from '../lib/i18n';
import type { DayOutlook } from '../lib/types';
import { FishRating } from './Fish';
import { Reasons } from './Reasons';
import { Card, colors, s } from './ui';

function useDayLabel() {
  const { t, lang } = useApp();
  const today = cairoDate(new Date());
  const tomorrow = cairoDate(new Date(Date.now() + 86_400_000));
  return (d: DayOutlook) => (d.date === today ? t('today') : d.date === tomorrow ? t('tomorrow') : dayOf(d.date + 'T12:00:00Z', lang));
}

/** A firm day (1 to 3): every good window, rated in fish, with its reasons. */
function FirmDay({ d }: { d: DayOutlook }) {
  const { t, lang } = useApp();
  const label = useDayLabel();
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontWeight: '800', color: colors.ink, fontSize: 15 }}>{label(d)}</Text>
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
}

/** An early day (4 to 10): one soft, dashed row with the best time and a clear "may change" label. */
function EarlyDay({ d }: { d: DayOutlook }) {
  const { t, lang } = useApp();
  const label = useDayLabel();
  const best = d.windows.slice().sort((a, b) => b.score - a.score)[0];
  const when = best ? rangeOf(best.start, best.end, lang) ?? t('allDay') : d.bestHour ? t('at', { time: timeOf(d.bestHour, lang) }) : '';
  return (
    <View style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#d9cfbb', borderRadius: 14, padding: 12, gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Text style={{ fontWeight: '800', color: colors.muted, fontSize: 15 }}>{label(d)}</Text>
        <View style={{ opacity: 0.55 }}><FishRating score={d.bestScore} size={12} /></View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Text style={{ color: colors.muted }}>{when} · {t(`score_${d.bestScore}` as Key)}</Text>
        <View style={{ backgroundColor: '#f1ebdd', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}>
          <Text style={{ color: '#7a6a45', fontSize: 12, fontWeight: '700' }}>{t('earlyGuess')}</Text>
        </View>
      </View>
    </View>
  );
}

/** Best fishing times: days 1 to 3 in full, days 4 to 10 as softer early guesses, and a reminder to check again. */
export function Windows({ days }: { days: DayOutlook[] }) {
  const { t } = useApp();
  const firm = days.filter((d) => d.confidence === 'firm');
  const early = days.filter((d) => d.confidence === 'early');

  return (
    <Card title={t('bestTimes')}>
      <View style={{ flexDirection: 'row', gap: 10, backgroundColor: colors.foam, borderRadius: 14, padding: 12, marginBottom: 14, alignItems: 'flex-start' }}>
        <Text style={{ fontSize: 16, color: colors.sea }}>↻</Text>
        <Text style={{ color: colors.sea, flex: 1, fontWeight: '600' }}>{t('checkAgain')}</Text>
      </View>

      <Text style={{ fontWeight: '800', color: colors.ink }}>{t('next3Days')}</Text>
      <Text style={[s.small, { marginBottom: 10 }]}>{t('next3DaysHint')}</Text>
      <View style={{ gap: 18 }}>
        {firm.map((d) => <FirmDay key={d.date} d={d} />)}
      </View>

      {early.length > 0 && (
        <>
          <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 18 }} />
          <Text style={{ fontWeight: '800', color: colors.muted }}>{t('furtherOut')}</Text>
          <Text style={[s.small, { marginBottom: 10 }]}>{t('furtherOutHint')}</Text>
          <View style={{ gap: 8 }}>
            {early.map((d) => <EarlyDay key={d.date} d={d} />)}
          </View>
        </>
      )}
    </Card>
  );
}
