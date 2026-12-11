import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { compass, dateTimeOf, rangeOf, timeOf } from '../../lib/format';
import type { Key } from '../../lib/i18n';
import { useCachedQuery } from '../../lib/query';
import type { Conditions, Spot } from '../../lib/types';
import { FishIcon, FishRating } from '../../components/Fish';
import { Banner, colors, s } from '../../components/ui';

const TYPE_BG = { shore: '#e3f4f3', pier: '#ece7f8', boat: '#ffe8e1' } as const;
const TYPE_FG = { shore: '#0a5c7a', pier: '#7c5cc4', boat: '#e0502f' } as const;

/** One spot with today's best fishing time, rated in fish. */
function SpotCard({ spot }: { spot: Spot }) {
  const { t, lang } = useApp();
  const c = useCachedQuery<Conditions>(`conditions:${spot.id}`, () => api.conditions(spot.id)).data;
  const today = c?.days[0];
  const best = today?.windows.slice().sort((a, b) => b.score - a.score)[0];
  const when = best ? rangeOf(best.start, best.end, lang) ?? t('allDay') : today?.bestHour ? t('at', { time: timeOf(today.bestHour, lang) }) : '';

  return (
    <Pressable onPress={() => router.push(`/spot/${spot.id}`)} style={({ pressed }) => [card, { opacity: pressed ? 0.85 : 1 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: TYPE_BG[spot.type], alignItems: 'center', justifyContent: 'center' }}>
          <FishIcon size={16} color={TYPE_FG[spot.type]} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '800', fontSize: 17, color: colors.ink }} numberOfLines={1}>{spot.name}</Text>
          <Text style={s.small} numberOfLines={1}>
            {t(`type_${spot.type}`)}
            {spot.shoreFacingDeg != null ? ' · ' + t('facing', { dir: compass(spot.shoreFacingDeg, lang) }) : ''}
            {' · '}{spot.isMine ? (spot.isPrivate ? t('privateSpot').split(' ')[0] : t('sharedSpot').split(' ')[0]) : t('sharedBy', { name: spot.ownerName ?? '' })}
          </Text>
        </View>
      </View>
      {today && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, backgroundColor: colors.sand, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, gap: 8, flexWrap: 'wrap' }}>
          <View>
            <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>{t('bestToday')}</Text>
            <Text style={{ color: colors.ink, fontWeight: '800' }}>{when} · {t(`score_${today.bestScore}` as Key)}</Text>
          </View>
          <FishRating score={today.bestScore} size={13} />
        </View>
      )}
    </Pressable>
  );
}

export default function SpotsScreen() {
  const { t, lang } = useApp();
  const q = useCachedQuery<Spot[]>('spots', api.spots);
  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={s.scroll}
      data={q.data ?? []}
      keyExtractor={(sp) => sp.id}
      refreshControl={<RefreshControl refreshing={q.loading} onRefresh={q.reload} />}
      ListHeaderComponent={q.offlineSince ? <Banner text={t('offlineBanner', { time: dateTimeOf(q.offlineSince, lang) })} /> : undefined}
      ListEmptyComponent={q.loading ? undefined : <Text style={s.muted}>{t('noSpots')}</Text>}
      renderItem={({ item }) => <SpotCard spot={item} />}
    />
  );
}

const card = { backgroundColor: colors.card, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: colors.line } as const;
