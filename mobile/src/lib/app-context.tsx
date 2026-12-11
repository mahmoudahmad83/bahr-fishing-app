import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, I18nManager, Platform } from 'react-native';
import * as Localization from 'expo-localization';
import * as Updates from 'expo-updates';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, loadSession, OfflineError, setSignedOutHandler } from './api';
import { translate, type Key, type Lang } from './i18n';
import { windText } from './format';
import { offline } from './storage';
import type { Me } from './types';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AppState {
  status: Status;
  me: Me | null;
  lang: Lang;
  t: (key: Key, vars?: Record<string, string | number>) => string;
  wind: (kmh: number | null | undefined) => string;
  signIn: (server: string, email: string, password: string) => Promise<void>;
  register: (server: string, email: string, password: string, invite: string) => Promise<void>;
  signOut: () => Promise<void>;
  saveMe: (patch: Partial<Me>) => Promise<void>;
  setLang: (lang: Lang) => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

const deviceLang = (): Lang => (Localization.getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'en');

/** Arabic needs a right-to-left layout, which React Native only applies after a reload. */
async function applyDirection(lang: Lang, t: (k: Key) => string) {
  if (Platform.OS === 'web') return;
  const rtl = lang === 'ar';
  if (I18nManager.isRTL === rtl) return;
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(rtl);
  try {
    await Updates.reloadAsync();
  } catch {
    Alert.alert(t('restartForLanguage'));
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [me, setMe] = useState<Me | null>(null);
  const [localLang, setLocalLang] = useState<Lang>(deviceLang());
  const lang: Lang = me?.language ?? localLang;

  const t = useCallback((key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
  const wind = useCallback((kmh: number | null | undefined) => windText(kmh, me?.units ?? 'kmh', lang), [me?.units, lang]);

  const loadMe = useCallback(async () => {
    try {
      const fresh = await api.me();
      setMe(fresh);
      await offline.save('me', fresh);
    } catch (e) {
      if (!(e instanceof OfflineError)) throw e;
      const cached = await offline.load<Me>('me');
      if (cached) setMe(cached.data);
    }
  }, []);

  useEffect(() => {
    setSignedOutHandler(() => {
      setMe(null);
      setStatus('signedOut');
    });
    (async () => {
      const stored = (await AsyncStorage.getItem('lang')) as Lang | null;
      if (stored) setLocalLang(stored);
      if (await loadSession()) {
        await loadMe().catch(() => undefined);
        setStatus('signedIn');
      } else {
        setStatus('signedOut');
      }
    })();
  }, [loadMe]);

  useEffect(() => {
    if (status !== 'loading') applyDirection(lang, (k) => translate(lang, k));
  }, [lang, status]);

  const value = useMemo<AppState>(() => ({
    status,
    me,
    lang,
    t,
    wind,
    async signIn(server, email, password) {
      await api.signIn(server, email, password);
      await loadMe();
      setStatus('signedIn');
    },
    async register(server, email, password, invite) {
      await api.register(server, email, password, invite);
      // A new account starts in the language the phone is using.
      await api.updateMe({ language: localLang, displayName: email.split('@')[0] });
      await loadMe();
      setStatus('signedIn');
    },
    async signOut() {
      await api.signOut();
      await offline.clear();
      setMe(null);
      setStatus('signedOut');
    },
    async saveMe(patch) {
      const updated = await api.updateMe(patch);
      setMe(updated);
      await offline.save('me', updated);
    },
    async setLang(l) {
      setLocalLang(l);
      await AsyncStorage.setItem('lang', l);
      if (me) {
        const updated = await api.updateMe({ language: l });
        setMe(updated);
      }
    },
  }), [status, me, lang, t, wind, loadMe, localLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}
