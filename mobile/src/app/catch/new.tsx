import { useEffect, useState } from 'react';
import { Image, ScrollView, Switch, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Location from 'expo-location';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { dateTimeOf } from '../../lib/format';
import { invalidate, useCachedQuery } from '../../lib/query';
import { offline } from '../../lib/storage';
import type { Catch, SpeciesItem, Spot } from '../../lib/types';
import { Banner, Button, Card, Chips, Field, s } from '../../components/ui';

const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));

/** Shrink to 1600 px wide JPEG before upload: plenty for a catch photo, kind to mobile data. */
async function shrink(uri: string): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: 1600 });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  return out.uri;
}

/** Log a new catch (optionally from a spot: spotId) or edit one (id). */
export default function NewCatch() {
  const p = useLocalSearchParams<{ spotId?: string; id?: string }>();
  const { t, lang } = useApp();
  const species = useCachedQuery<SpeciesItem[]>('species', api.species);
  const spots = useCachedQuery<Spot[]>('spots', api.spots);

  const [spotId, setSpotId] = useState<string | null>(p.spotId ?? null);
  const [speciesId, setSpeciesId] = useState<number | null>(null);
  const [hoursAgo, setHoursAgo] = useState(0);
  const [caughtAt, setCaughtAt] = useState<string | null>(null); // fixed time when editing
  const [length, setLength] = useState('');
  const [weight, setWeight] = useState('');
  const [bait, setBait] = useState('');
  const [released, setReleased] = useState(true);
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [pos, setPos] = useState<{ lat: number; lon: number } | null>(null);
  const [locationOff, setLocationOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (p.id) {
      offline.load<Catch[]>('catches').then((c) => {
        const x = c?.data.find((k) => k.id === p.id);
        if (!x) return;
        setSpotId(x.spotId);
        setSpeciesId(x.speciesId);
        setCaughtAt(x.caughtAt);
        setLength(x.lengthCm?.toString() ?? '');
        setWeight(x.weightKg?.toString() ?? '');
        setBait(x.baitOrMethod ?? '');
        setReleased(x.released);
        setNotes(x.notes ?? '');
        setPos({ lat: x.lat, lon: x.lon });
      });
      return;
    }
    (async () => {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return setLocationOff(true);
      const here = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setPos({ lat: here.coords.latitude, lon: here.coords.longitude });
    })().catch(() => setLocationOff(true));
  }, [p.id]);

  async function pick(camera: boolean) {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets[0]) setPhoto(await shrink(res.assets[0].uri));
  }

  async function save() {
    if (!spotId && !pos) return setError(t('needSpotOrLocation'));
    setBusy(true);
    setError(null);
    try {
      const body = {
        spotId,
        caughtAt: caughtAt ?? new Date(Date.now() - hoursAgo * 3_600_000).toISOString(),
        lat: pos?.lat ?? null,
        lon: pos?.lon ?? null,
        speciesId,
        lengthCm: num(length),
        weightKg: num(weight),
        baitOrMethod: bait.trim() || null,
        released,
        notes: notes.trim() || null,
      };
      const saved = p.id ? await api.updateCatch(p.id, body) : await api.createCatch(body);
      if (photo) await api.uploadPhoto(saved.id, photo);
      invalidate('catches', `catch:${saved.id}`);
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const mySpots = (spots.data ?? []);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: p.id ? t('edit') : t('logCatch') }} />

      <Card title={t('species')}>
        <Chips<number> value={speciesId} onChange={setSpeciesId}
          options={(species.data ?? []).map((x) => ({ value: x.id, label: lang === 'ar' ? x.nameAr : x.nameEn }))} />
      </Card>

      <Card title={t('when')}>
        {caughtAt ? <Text>{dateTimeOf(caughtAt, lang)}</Text> : (
          <Chips<number> value={hoursAgo} onChange={setHoursAgo}
            options={[0, 1, 2, 3, 6, 12].map((n) => ({ value: n, label: n === 0 ? t('justNow') : t('hoursAgo', { n }) }))} />
        )}
      </Card>

      <Card title={t('spot')}>
        <Chips<string> value={spotId ?? ''} onChange={(v) => setSpotId(v || null)}
          options={[{ value: '', label: t('autoSpot') }, ...mySpots.map((x) => ({ value: x.id, label: x.name }))]} />
        {locationOff && <Text style={[s.small, { marginTop: 8 }]}>{t('locationOff')}</Text>}
      </Card>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Field label={t('length')} value={length} onChangeText={setLength} keyboardType="decimal-pad" /></View>
        <View style={{ flex: 1 }}><Field label={t('weight')} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" /></View>
      </View>
      <Field label={t('bait')} value={bait} onChangeText={setBait} maxLength={200} />

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text>{released ? t('released') : t('kept')}</Text>
          <Switch value={released} onValueChange={setReleased} />
        </View>
      </Card>

      <Card>
        {photo && <Image source={{ uri: photo }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 8, marginBottom: 8 }} />}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Button kind="secondary" title={t('takePhoto')} onPress={() => pick(true)} /></View>
          <View style={{ flex: 1 }}><Button kind="secondary" title={photo ? t('removePhoto') : t('pickPhoto')} onPress={() => (photo ? setPhoto(null) : pick(false))} /></View>
        </View>
      </Card>

      <Field label={t('notes')} value={notes} onChangeText={setNotes} multiline maxLength={2000} style={[s.input, { minHeight: 70, textAlignVertical: 'top' }]} />
      {error && <Banner kind="error" text={error} />}
      <Button title={t('save')} onPress={save} busy={busy} />
    </ScrollView>
  );
}
