import { FlatList, Image, Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { dateTimeOf } from '../../lib/format';
import { useCachedQuery } from '../../lib/query';
import type { Catch } from '../../lib/types';
import { Banner, Button, Card, colors, ScoreBadge, s } from '../../components/ui';

export default function CatchesScreen() {
  const { t, lang } = useApp();
  const q = useCachedQuery<Catch[]>('catches', api.catches);

  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={s.scroll}
      data={q.data ?? []}
      keyExtractor={(c) => c.id}
      refreshControl={<RefreshControl refreshing={q.loading} onRefresh={q.reload} />}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <Button title={t('logCatch')} onPress={() => router.push('/catch/new')} />
          {q.offlineSince && <Banner text={t('offlineBanner', { time: dateTimeOf(q.offlineSince, lang) })} />}
        </View>
      }
      ListEmptyComponent={q.loading ? undefined : <Text style={s.muted}>{t('noCatches')}</Text>}
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push(`/catch/${item.id}`)}>
          <Card>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              {item.hasPhoto && <Image source={api.photoSource(item.id)} style={{ width: 56, height: 56, borderRadius: 8 }} />}
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', fontSize: 16, color: colors.ink }}>
                  {(lang === 'ar' ? item.speciesAr : item.speciesEn) ?? '—'}
                  {item.lengthCm ? ` · ${item.lengthCm} cm` : ''}
                </Text>
                <Text style={s.small}>{dateTimeOf(item.caughtAt, lang)}{item.spotName ? ` · ${item.spotName}` : ''}</Text>
                <Text style={s.small}>{item.released ? t('released') : t('kept')}{item.baitOrMethod ? ` · ${item.baitOrMethod}` : ''}</Text>
              </View>
              {item.conditions && <ScoreBadge score={item.conditions.score} size="sm" />}
            </View>
          </Card>
        </Pressable>
      )}
    />
  );
}
