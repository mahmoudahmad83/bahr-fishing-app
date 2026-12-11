import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, getServerUrl, OfflineError } from '../lib/api';
import { useApp } from '../lib/app-context';
import { Banner, Button, Chips, colors, Field, s } from '../components/ui';
import type { Lang } from '../lib/i18n';

export default function SignIn() {
  const { t, lang, setLang, signIn, register } = useApp();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [server, setServer] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [invite, setInvite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setServer(getServerUrl()), []);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'in') await signIn(server, email.trim(), password);
      else await register(server, email.trim(), password, invite.trim());
    } catch (e) {
      if (e instanceof OfflineError) setError(t('cannotReach'));
      else if (e instanceof ApiError && e.message === 'bad_login') setError(t('badLogin'));
      else setError((e as Error).message || t('error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[s.scroll, { paddingTop: 40 }]} keyboardShouldPersistTaps="handled">
          <Text style={[s.h1, { fontSize: 28, color: colors.seaDark }]}>{t('appName')}</Text>
          <View style={{ alignItems: 'flex-start', marginVertical: 8 }}>
            <Chips<Lang> value={lang} onChange={setLang} options={[{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }]} />
          </View>
          <Field label={t('serverUrl')} value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <Field label={t('email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" />
          <Field label={t('password')} value={password} onChangeText={setPassword} secureTextEntry textContentType={mode === 'in' ? 'password' : 'newPassword'} />
          {mode === 'up' && <Field label={t('inviteCode')} value={invite} onChangeText={setInvite} autoCapitalize="none" autoCorrect={false} />}
          {error && <Banner kind="error" text={error} />}
          <Button title={mode === 'in' ? t('signIn') : t('register')} onPress={submit} busy={busy}
            disabled={!server || !email || password.length < 8 || (mode === 'up' && !invite)} />
          <Pressable onPress={() => setMode(mode === 'in' ? 'up' : 'in')} style={{ padding: 12, alignItems: 'center' }}>
            <Text style={{ color: colors.sea, fontWeight: '600' }}>{mode === 'in' ? t('needAccount') : t('haveAccount')}</Text>
          </Pressable>
          <Text style={s.small}>{t('safety')}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
