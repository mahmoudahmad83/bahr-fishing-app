import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import Constants from 'expo-constants';
import { getServerUrl } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import type { Lang } from '../../lib/i18n';
import { Banner, Button, Card, Chips, Field, s } from '../../components/ui';

export default function Settings() {
  const { t, me, lang, setLang, saveMe, signOut } = useApp();
  const [name, setName] = useState('');
  const [maxWind, setMaxWind] = useState('');
  const [maxWave, setMaxWave] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (!me) return;
    setName(me.displayName);
    setMaxWind(String(me.maxWindKmh));
    setMaxWave(String(me.maxWaveM));
  }, [me]);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await saveMe({ displayName: name.trim(), maxWindKmh: Number(maxWind.replace(',', '.')), maxWaveM: Number(maxWave.replace(',', '.')) });
      setMsg({ text: t('saved') });
    } catch (e) {
      setMsg({ text: (e as Error).message, error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
      <Card title={t('language')}>
        <Chips<Lang> value={lang} onChange={setLang} options={[{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }]} />
      </Card>
      <Card title={t('units')}>
        <Chips<'kmh' | 'knots'> value={me?.units ?? 'kmh'} onChange={(u) => saveMe({ units: u })}
          options={[{ value: 'kmh', label: t('kmh') }, { value: 'knots', label: t('knots') }]} />
      </Card>
      <Card title={t('myLimits')}>
        <Field label={t('maxWind')} value={maxWind} onChangeText={setMaxWind} keyboardType="decimal-pad" />
        <Field label={t('maxWave')} value={maxWave} onChangeText={setMaxWave} keyboardType="decimal-pad" />
        <Text style={s.small}>{t('limitsHint')}</Text>
      </Card>
      <Card title={t('profile')}>
        <Field label={t('displayName')} value={name} onChangeText={setName} maxLength={80} />
        <Text style={s.small}>{me?.email}</Text>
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
