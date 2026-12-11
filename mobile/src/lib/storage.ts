import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** Tokens go to the device keychain/keystore; on web (dev only) they fall back to AsyncStorage. */
export const secure = {
  async get(key: string): Promise<string | null> {
    if (Platform.OS === 'web') return AsyncStorage.getItem(key);
    return SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string | null): Promise<void> {
    if (Platform.OS === 'web') {
      if (value === null) await AsyncStorage.removeItem(key);
      else await AsyncStorage.setItem(key, value);
      return;
    }
    if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  },
};

export interface Cached<T> {
  savedAt: string;
  data: T;
}

/** Last good copy of a response, so the app still shows the last forecast with no signal at sea. */
export const offline = {
  async save<T>(key: string, data: T): Promise<void> {
    const entry: Cached<T> = { savedAt: new Date().toISOString(), data };
    await AsyncStorage.setItem('cache:' + key, JSON.stringify(entry));
  },
  async load<T>(key: string): Promise<Cached<T> | null> {
    const raw = await AsyncStorage.getItem('cache:' + key);
    return raw ? (JSON.parse(raw) as Cached<T>) : null;
  },
  async clear(): Promise<void> {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('cache:'));
    await AsyncStorage.multiRemove(keys);
  },
};
