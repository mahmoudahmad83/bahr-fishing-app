import { Alert, Image, ScrollView, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { arrowRotation, compass, dateTimeOf, fixed } from '../../lib/format';
import { relationKey } from '../../lib/i18n';
import { invalidate, useCachedQuery } from '../../lib/query';
import type { Catch } from '../../lib/types';
import { Reasons } from '../../components/Reasons';
import { Banner, Button, Card, colors, Loading, Row, ScoreBadge, s } from '../../components/ui';

export default function CatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, wind } = useApp();
  const q = useCachedQuery<Catch>(`catch:${id}`, () => api.catch(id));
  const c = q.data;

  if (!c) return q.loading ? <Loading /> : <View style={s.scroll}><Banner kind="error" text={q.error?.message ?? t('error')} /></View>;

  function remove() {
    Alert.alert(t('deleteCatchQ'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: async () => { await api.deleteCatch(id); invalidate('catches'); router.back(); } },
    ]);
  }

  const name = (lang === 'ar' ? c.speciesAr : c.speciesEn) ?? '—';
  const h = c.conditions?.hour;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.scroll}>
      <Stack.Screen options={{ title: name }} />
      {c.hasPhoto && <Image source={api.photoSource(c.id)} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 12 }} />}
      <Card>
        <Row label={t('when')} value={dateTimeOf(c.caughtAt, lang)} />
        {c.spotName && <Row label={t('spot')} value={c.spotName} />}
        <Row label={t('length')} value={fixed(c.lengthCm, 0)} />
        <Row label={t('weight')} value={fixed(c.weightKg, 2)} />
        {c.baitOrMethod && <Row label={t('bait')} value={c.baitOrMethod} />}
        <Row label="" value={c.released ? t('released') : t('kept')} />
        {c.notes && <Text style={{ marginTop: 8, color: colors.ink }}>{c.notes}</Text>}
      </Card>

      <Card title={t('conditionsAtCatch')} right={c.conditions ? <ScoreBadge score={c.conditions.score} size="sm" /> : undefined}>
        {!h ? <Text style={s.muted}>{t('noConditions')}</Text> : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              {h.windFromDeg != null && <Text style={{ fontSize: 20, color: colors.sea, transform: [{ rotate: arrowRotation(h.windFromDeg) }] }}>↑</Text>}
              <Text style={{ fontWeight: '700' }}>
                {wind(h.windKmh)} {compass(h.windFromDeg, lang)}
                {c.conditions!.windRelation !== 'none' ? ` · ${t(relationKey(c.conditions!.windRelation))}` : ''}
              </Text>
            </View>
            <Row label={t('waves')} value={fixed(h.waveM, 1, ' m')} />
            <Row label={t('seaTemp')} value={fixed(h.seaTempC, 1, ' °C')} />
            <Row label={t('pressure')} value={fixed(h.pressureHpa, 0, ' hPa')} />
            <View style={{ marginTop: 8 }}><Reasons reasons={c.conditions!.reasons} /></View>
          </>
        )}
      </Card>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Button kind="secondary" title={t('edit')} onPress={() => router.push({ pathname: '/catch/new', params: { id: c.id } })} /></View>
        <View style={{ flex: 1 }}><Button kind="danger" title={t('delete')} onPress={remove} /></View>
      </View>
    </ScrollView>
  );
}
