import { useEffect, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { offline } from '../../lib/storage';
import { invalidate } from '../../lib/query';
import type { SpotType, Spot } from '../../lib/types';
import { CompassPicker } from '../../components/CompassPicker';
import { Banner, Button, Card, Chips, colors, Field, s } from '../../components/ui';

/** New spot (from a long-press on the map: lat/lon) or edit (id). */
export default function EditSpot() {
  const p = useLocalSearchParams<{ id?: string; lat?: string; lon?: string }>();
  const { t } = useApp();
  const [name, setName] = useState('');
  const [lat, setLat] = useState(Number(p.lat ?? 0));
  const [lon, setLon] = useState(Number(p.lon ?? 0));
  const [type, setType] = useState<SpotType>('shore');
  // Most of the Hurghada coast faces east, so that is the default.
  const [facing, setFacing] = useState<number | null>(90);
  const [isPrivate, setPrivate] = useState(true);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!p.id) return;
    offline.load<Spot[]>('spots').then((c) => {
      const sp = c?.data.find((x) => x.id === p.id);
      if (!sp) return;
      setName(sp.name);
      setLat(sp.lat);
      setLon(sp.lon);
      setType(sp.type);
      setFacing(sp.shoreFacingDeg);
      setPrivate(sp.isPrivate);
      setNotes(sp.notes ?? '');
    });
  }, [p.id]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const body = { name: name.trim(), lat, lon, type, shoreFacingDeg: type === 'boat' ? null : facing, isPrivate, notes: notes.trim() || null };
      const saved = p.id ? await api.updateSpot(p.id, body) : await api.createSpot(body);
      invalidate('spots', `conditions:${saved.id}`);
      if (p.id) router.back();
      else router.replace(`/spot/${saved.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: p.id ? t('editSpot') : t('newSpot') }} />
      <Field label={t('spotName')} value={name} onChangeText={setName} maxLength={100} />
      <Text style={s.small}>{lat.toFixed(5)}, {lon.toFixed(5)}</Text>

      <Card title={t('spotType')}>
        <Chips<SpotType> value={type} onChange={setType}
          options={(['shore', 'pier', 'boat'] as const).map((v) => ({ value: v, label: t(`type_${v}`) }))} />
      </Card>

      {type !== 'boat' && (
        <Card title={t('shoreFacing')}>
          <CompassPicker value={facing} onChange={setFacing} />
          <Text style={[s.small, { marginTop: 8 }]}>{t('shoreFacingHint')}</Text>
        </Card>
      )}

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: colors.ink, flex: 1 }}>{isPrivate ? t('privateSpot') : t('sharedSpot')}</Text>
          <Switch value={!isPrivate} onValueChange={(v) => setPrivate(!v)} />
        </View>
      </Card>

      <Field label={t('notes')} value={notes} onChangeText={setNotes} multiline maxLength={2000} style={[s.input, { minHeight: 80, textAlignVertical: 'top' }]} />
      {error && <Banner kind="error" text={error} />}
      <Button title={t('save')} onPress={save} busy={busy} disabled={!name.trim() || (type !== 'boat' && facing == null)} />
    </ScrollView>
  );
}
