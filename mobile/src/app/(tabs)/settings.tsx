import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { getServerUrl } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import type { Lang } from '../../lib/i18n';
import { FishIcon } from '../../components/Fish';
import { Banner, Button, Card, colors, Field, s, Segmented, Stepper } from '../../components/ui';

export default function Settings() {
  const { t, me, lang, setLang, saveMe, signOut, wind } = useApp();
  const [name, setName] = useState('');
  const [maxWind, setMaxWind] = useState(25);
  const [maxWave, setMaxWave] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (!me) return;
    setName(me.displayName);
    setMaxWind(me.maxWindKmh);
    setMaxWave(me.maxWaveM);
  }, [me]);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await saveMe({ displayName: name.trim(), maxWindKmh: maxWind, maxWaveM: maxWave });
      setMsg({ text: t('saved') });
    } catch (e) {
      setMsg({ text: (e as Error).message, error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.foam, alignItems: 'center', justifyContent: 'center' }}>
          <FishIcon size={18} color={colors.sea} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.ink }}>{me?.displayName || '—'}</Text>
          <Text style={s.small}>{me?.email}</Text>
        </View>
      </View>

      <Card title={t('myLimits')}>
        <Stepper label={t('maxWind')} value={maxWind} step={1} min={5} max={80} format={(v) => wind(v)} onChange={setMaxWind} />
        <Stepper label={t('maxWave')} value={maxWave} step={0.1} min={0.2} max={5} format={(v) => `${v.toFixed(1)} m`} onChange={setMaxWave} />
        <Text style={[s.small, { marginTop: 6 }]}>{t('limitsHint')}</Text>
      </Card>

      <Card title={t('language')}>
        <Segmented<Lang> value={lang} onChange={setLang} options={[{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }]} />
      </Card>
      <Card title={t('units')}>
        <Segmented<'kmh' | 'knots'> value={me?.units ?? 'kmh'} onChange={(u) => saveMe({ units: u })}
          options={[{ value: 'kmh', label: t('kmh') }, { value: 'knots', label: t('knots') }]} />
      </Card>
      <Card title={t('profile')}>
        <Field label={t('displayName')} value={name} onChangeText={setName} maxLength={80} />
      </Card>
      {msg && <Banner kind={msg.error ? 'error' : 'warn'} text={msg.text} />}
      <Button title={t('save')} onPress={save} busy={busy} />
      <Card title={t('about')}>
        <Text style={s.small}>{t('version', { v: Constants.expoConfig?.version ?? '' })} · {getServerUrl()}</Text>
        <Text style={s.small}>{t('attribution')}</Text>
        <Text style={s.small}>{t('safety')}</Text>
      </Card>
      <Button kind="danger" title={t('signOut')} onPress={signOut} />
    </ScrollView>
  );
}
