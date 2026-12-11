import { Alert, Image, ScrollView, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { arrowRotation, compass, dateTimeOf, fixed } from '../../lib/format';
import { relationKey, type Key } from '../../lib/i18n';
import { invalidate, useCachedQuery } from '../../lib/query';
import type { Catch } from '../../lib/types';
import { FishIcon, FishRating } from '../../components/Fish';
import { Reasons } from '../../components/Reasons';
import { Banner, Button, Card, colors, Loading, Row, s, Stat } from '../../components/ui';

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
  const cond = c.conditions;
  const h = cond?.hour;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.scroll}>
      <Stack.Screen options={{ title: '', headerShadowVisible: false, headerStyle: { backgroundColor: colors.seaDark } }} />
      {c.hasPhoto
        ? <Image source={api.photoSource(c.id)} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 20 }} />
        : <View style={{ height: 130, borderRadius: 20, backgroundColor: colors.foam, alignItems: 'center', justifyContent: 'center' }}><FishIcon size={52} color={colors.sea} /></View>}
      <View>
        <Text style={s.h1}>{name}</Text>
        <Text style={s.muted}>{dateTimeOf(c.caughtAt, lang)}{c.spotName ? ` · ${c.spotName}` : ''}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat label={t('length')} value={fixed(c.lengthCm, 0)} />
        <Stat label={t('weight')} value={fixed(c.weightKg, 1)} />
        <Stat label={t('releasedOrKept')} value={c.released ? t('released') : t('kept')} />
      </View>
      {(c.baitOrMethod || c.notes) && (
        <Card>
          {c.baitOrMethod && <Row label={t('bait')} value={c.baitOrMethod} />}
          {c.notes && <Text style={{ marginTop: 8, color: colors.ink }}>{c.notes}</Text>}
        </Card>
      )}

      <Card title={t('conditionsAtCatch')}>
        {!h || !cond ? <Text style={s.muted}>{t('noConditions')}</Text> : (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <FishRating score={cond.score} size={18} />
              <Text style={{ fontWeight: '800', color: colors.ink }}>{cond.overLimit ? t('overLimit') : t(`score_${cond.score}` as Key)}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Stat label={t('windLabel')} value={wind(h.windKmh)}
                sub={`${compass(h.windFromDeg, lang)}${cond.windRelation !== 'none' ? ' · ' + t(relationKey(cond.windRelation)) : ''}`}
                icon={h.windFromDeg != null ? <Text style={{ color: colors.sea, transform: [{ rotate: arrowRotation(h.windFromDeg) }] }}>↑</Text> : undefined} />
              <Stat label={t('waves')} value={fixed(h.waveM, 1, ' m')} />
              <Stat label={t('seaTemp')} value={fixed(h.seaTempC, 1, '°')} />
            </View>
            <Reasons reasons={cond.reasons} />
          </View>
        )}
      </Card>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Button kind="secondary" title={t('edit')} onPress={() => router.push({ pathname: '/catch/new', params: { id: c.id } })} /></View>
        <View style={{ flex: 1 }}><Button kind="danger" title={t('delete')} onPress={remove} /></View>
      </View>
    </ScrollView>
  );
}
