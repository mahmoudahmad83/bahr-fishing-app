import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, getServerUrl, OfflineError } from '../lib/api';
import { useApp } from '../lib/app-context';
import Svg, { Path } from 'react-native-svg';
import { Banner, Button, colors, Field, s, Segmented } from '../components/ui';
import { FishIcon } from '../components/Fish';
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
    <SafeAreaView style={[s.screen, { backgroundColor: colors.seaDark }]} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView style={{ backgroundColor: colors.sand }} contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          <View style={{ backgroundColor: colors.seaDark, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 64, overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18, opacity: 0.9 }}>
              <FishIcon size={22} color="#ffb199" />
              <FishIcon size={16} color="#7fd8cc" />
              <FishIcon size={12} color="#e8f6f5" />
            </View>
            <Text style={{ color: colors.white, fontSize: 34, fontWeight: '800' }}>{t('appName')}</Text>
            <Text style={{ color: '#bfe1ea', fontSize: 16, marginTop: 6 }}>{t('tagline')}</Text>
            <Svg style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} width="100%" height={40} viewBox="0 0 100 40" preserveAspectRatio="none">
              <Path d="M0 22 C 18 10, 32 34, 50 22 S 82 10, 100 22 L100 40 L0 40Z" fill={colors.sand} />
            </Svg>
          </View>
          <View style={[s.scroll, { paddingTop: 4 }]}>
          <Segmented<Lang> value={lang} onChange={setLang} options={[{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }]} />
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
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
