import { Alert, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { dateTimeOf } from '../../lib/format';
import { invalidate, useCachedQuery } from '../../lib/query';
import type { Conditions } from '../../lib/types';
import { DetailsCard, SpotHero, WhyCard } from '../../components/ConditionsCard';
import { ForecastChart } from '../../components/ForecastChart';
import { HookIcon } from '../../components/Icons';
import { SunMoonCard } from '../../components/SunMoonCard';
import { Windows } from '../../components/Windows';
import { Banner, Button, colors, Loading, s } from '../../components/ui';

export default function SpotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useApp();
  const q = useCachedQuery<Conditions>(`conditions:${id}`, () => api.conditions(id));
  const c = q.data;

  function remove() {
    Alert.alert(t('deleteSpotQ'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: async () => { await api.deleteSpot(id); invalidate('spots'); router.back(); } },
    ]);
  }

  if (!c) {
    return q.loading ? <Loading text={t('loading')} /> : (
      <View style={[s.screen, s.scroll]}>
        <Banner kind="error" text={q.error?.message ?? t('error')} />
        <Button title={t('retry')} onPress={q.reload} />
      </View>
    );
  }

  return (
    <ScrollView style={s.screen} refreshControl={<RefreshControl refreshing={q.loading} onRefresh={q.reload} tintColor={colors.white} />}>
      <Stack.Screen options={{ title: '', headerShadowVisible: false, headerStyle: { backgroundColor: colors.seaDark } }} />
      <SpotHero spot={c.spot} now={c.now} />
      <View style={[s.scroll, { paddingTop: 4 }]}>
        {q.offlineSince && <Banner text={t('offlineBanner', { time: dateTimeOf(q.offlineSince, lang) })} />}
        {c.stale && <Banner text={t('staleBanner', { time: dateTimeOf(c.fetchedAt, lang) })} />}
        {c.now && <WhyCard now={c.now} />}
        <Windows days={c.days} />
        <Button title={t('logCatch')} icon={<HookIcon color={colors.white} size={20} />}
          onPress={() => router.push({ pathname: '/catch/new', params: { spotId: c.spot.id } })} />
        <ForecastChart hours={c.hours} maxWindKmh={c.limits.maxWindKmh} maxWaveM={c.limits.maxWaveM} />
        <SunMoonCard lat={c.spot.lat} lon={c.spot.lon} />
        {c.now && <DetailsCard now={c.now} />}
        {c.spot.notes ? <Text style={s.muted}>{c.spot.notes}</Text> : null}
        {c.spot.isMine && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Button kind="secondary" title={t('edit')} onPress={() => router.push({ pathname: '/spot/edit', params: { id: c.spot.id } })} /></View>
            <View style={{ flex: 1 }}><Button kind="danger" title={t('delete')} onPress={remove} /></View>
          </View>
        )}
        <Text style={s.small}>{t('updated', { time: dateTimeOf(c.fetchedAt, lang) })}</Text>
        <Text style={s.small}>{t('safety')}</Text>
        <Text style={s.small}>{t('attribution')}</Text>
      </View>
    </ScrollView>
  );
}
