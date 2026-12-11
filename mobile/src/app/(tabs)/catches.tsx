import { FlatList, Image, Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { dateTimeOf } from '../../lib/format';
import { useCachedQuery } from '../../lib/query';
import type { Catch } from '../../lib/types';
import { FishIcon, FishRating } from '../../components/Fish';
import { HookIcon } from '../../components/Icons';
import { Banner, Button, colors, s, Stat } from '../../components/ui';

function Pill({ text, tone = 'sea' }: { text: string; tone?: 'sea' | 'coral' }) {
  return (
    <View style={{ backgroundColor: tone === 'sea' ? colors.foam : colors.coralSoft, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}>
      <Text style={{ color: tone === 'sea' ? colors.sea : '#b2361f', fontWeight: '700', fontSize: 12 }}>{text}</Text>
    </View>
  );
}

export default function CatchesScreen() {
  const { t, lang } = useApp();
  const q = useCachedQuery<Catch[]>('catches', api.catches);
  const list = q.data ?? [];
  const biggest = list.reduce<Catch | null>((m, c) => ((c.lengthCm ?? 0) > (m?.lengthCm ?? 0) ? c : m), null);

  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={s.scroll}
      data={list}
      keyExtractor={(c) => c.id}
      refreshControl={<RefreshControl refreshing={q.loading} onRefresh={q.reload} />}
      ListHeaderComponent={
        <View style={{ gap: 14 }}>
          {list.length > 0 && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Stat label={t('catchesCount')} value={String(list.length)} />
              <Stat label={t('releasedCount')} value={String(list.filter((c) => c.released).length)} />
              <Stat label={t('biggest')} value={biggest?.lengthCm ? `${biggest.lengthCm} cm` : '–'} sub={biggest ? ((lang === 'ar' ? biggest.speciesAr : biggest.speciesEn) ?? '') : undefined} />
            </View>
          )}
          <Button title={t('logCatch')} icon={<HookIcon color={colors.white} size={20} />} onPress={() => router.push('/catch/new')} />
          {q.offlineSince && <Banner text={t('offlineBanner', { time: dateTimeOf(q.offlineSince, lang) })} />}
        </View>
      }
      ListEmptyComponent={q.loading ? undefined : (
        <View style={{ alignItems: 'center', padding: 24, gap: 10 }}>
          <FishIcon size={40} color="#c9d9dd" />
          <Text style={s.muted}>{t('noCatches')}</Text>
        </View>
      )}
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push(`/catch/${item.id}`)} style={({ pressed }) => [card, { opacity: pressed ? 0.85 : 1 }]}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            {item.hasPhoto
              ? <Image source={api.photoSource(item.id)} style={{ width: 64, height: 64, borderRadius: 16 }} />
              : <View style={{ width: 64, height: 64, borderRadius: 16, backgroundColor: colors.foam, alignItems: 'center', justifyContent: 'center' }}><FishIcon size={20} color={colors.sea} /></View>}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontWeight: '800', fontSize: 17, color: colors.ink }} numberOfLines={1}>{(lang === 'ar' ? item.speciesAr : item.speciesEn) ?? '—'}</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {item.lengthCm ? <Pill text={`${item.lengthCm} cm`} /> : null}
                {item.weightKg ? <Pill text={`${item.weightKg} kg`} /> : null}
                <Pill tone={item.released ? 'sea' : 'coral'} text={item.released ? t('released') : t('kept')} />
              </View>
              <Text style={s.small} numberOfLines={1}>{dateTimeOf(item.caughtAt, lang)}{item.spotName ? ` · ${item.spotName}` : ''}</Text>
            </View>
          </View>
          {item.conditions && (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Text style={[s.small, { flexShrink: 1 }]} numberOfLines={1}>{item.baitOrMethod ?? ''}</Text>
              <FishRating score={item.conditions.score} size={12} />
            </View>
          )}
        </Pressable>
      )}
    />
  );
}

const card = { backgroundColor: colors.card, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: colors.line } as const;
