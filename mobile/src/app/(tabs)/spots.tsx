import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { compass, dateTimeOf } from '../../lib/format';
import { useCachedQuery } from '../../lib/query';
import type { Spot } from '../../lib/types';
import { Banner, Card, colors, s } from '../../components/ui';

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
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push(`/spot/${item.id}`)}>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: colors.ink }}>{item.name}</Text>
              <Text style={s.muted}>{t(`type_${item.type}`)}</Text>
            </View>
            <Text style={s.small}>
              {item.shoreFacingDeg != null ? `→ ${compass(item.shoreFacingDeg, lang)} · ` : ''}
              {item.isMine ? (item.isPrivate ? t('privateSpot') : t('sharedSpot')) : t('sharedBy', { name: item.ownerName ?? '' })}
            </Text>
          </Card>
        </Pressable>
      )}
    />
  );
}
