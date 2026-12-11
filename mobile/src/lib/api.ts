import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { secure } from './storage';
import type { Catch, Conditions, Me, SaveCatch, SaveSpot, SpeciesItem, Spot } from './types';

const DEFAULT_URL = (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? 'http://localhost:8080';

export class ApiError extends Error {
  constructor(public status: number, message: string, public fieldErrors?: Record<string, string[]>) {
    super(message);
  }
}

/** Thrown when the phone cannot reach the server at all (no signal, wrong URL, server down). */
export class OfflineError extends Error {}

interface Tokens {
  accessToken: string;
  refreshToken: string;
}

let baseUrl = DEFAULT_URL;
let tokens: Tokens | null = null;
let onSignedOut: (() => void) | null = null;

export async function loadSession(): Promise<boolean> {
  baseUrl = (await AsyncStorage.getItem('serverUrl')) ?? DEFAULT_URL;
  const raw = await secure.get('tokens');
  tokens = raw ? (JSON.parse(raw) as Tokens) : null;
  return tokens !== null;
}

export const getServerUrl = () => baseUrl;
export const setSignedOutHandler = (fn: () => void) => (onSignedOut = fn);

async function setTokens(t: Tokens | null) {
  tokens = t;
  await secure.set('tokens', t ? JSON.stringify(t) : null);
}

async function setServerUrl(url: string) {
  baseUrl = url.trim().replace(/\/+$/, '');
  await AsyncStorage.setItem('serverUrl', baseUrl);
}

async function raw(path: string, init: RequestInit = {}, auth = true): Promise<Response> {
  const headers = new Headers(init.headers);
  if (auth && tokens) headers.set('Authorization', `Bearer ${tokens.accessToken}`);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  try {
    return await fetch(baseUrl + path, { ...init, headers });
  } catch {
    throw new OfflineError('offline');
  }
}

async function refresh(): Promise<boolean> {
  if (!tokens) return false;
  const res = await raw('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: tokens.refreshToken }) }, false);
  if (!res.ok) return false;
  await setTokens(await res.json());
  return true;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await raw(path, init);
  if (res.status === 401 && (await refresh())) res = await raw(path, init);
  if (res.status === 401) {
    await setTokens(null);
    onSignedOut?.();
    throw new ApiError(401, 'signed_out');
  }
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

async function toError(res: Response): Promise<ApiError> {
  try {
    const body = await res.json();
    const fields = body.errors as Record<string, string[]> | undefined;
    const msg = fields ? Object.values(fields).flat().join('\n') : body.detail ?? body.title ?? res.statusText;
    return new ApiError(res.status, msg, fields);
  } catch {
    return new ApiError(res.status, res.statusText || `HTTP ${res.status}`);
  }
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  async signIn(serverUrl: string, email: string, password: string) {
    await setServerUrl(serverUrl);
    const res = await raw('/auth/login', { method: 'POST', body: json({ email, password }) }, false);
    if (!res.ok) throw res.status === 401 ? new ApiError(401, 'bad_login') : await toError(res);
    await setTokens(await res.json());
  },

  async register(serverUrl: string, email: string, password: string, inviteCode: string) {
    await setServerUrl(serverUrl);
    const res = await raw('/auth/register', {
      method: 'POST',
      body: json({ email, password }),
      headers: { 'X-Invite-Code': inviteCode },
    }, false);
    if (!res.ok) throw await toError(res);
    await api.signIn(serverUrl, email, password);
  },

  async signOut() {
    await setTokens(null);
  },

  me: () => request<Me>('/me'),
  updateMe: (m: Partial<Me>) => request<Me>('/me', { method: 'PUT', body: json(m) }),

  spots: () => request<Spot[]>('/spots'),
  createSpot: (s: SaveSpot) => request<Spot>('/spots', { method: 'POST', body: json(s) }),
  updateSpot: (id: string, s: SaveSpot) => request<Spot>(`/spots/${id}`, { method: 'PUT', body: json(s) }),
  deleteSpot: (id: string) => request<void>(`/spots/${id}`, { method: 'DELETE' }),
  conditions: (id: string, refresh = false) => request<Conditions>(`/spots/${id}/conditions${refresh ? '?refresh=true' : ''}`),

  species: () => request<SpeciesItem[]>('/species'),
  catches: () => request<Catch[]>('/catches'),
  catch: (id: string) => request<Catch>(`/catches/${id}`),
  createCatch: (c: SaveCatch) => request<Catch>('/catches', { method: 'POST', body: json(c) }),
  updateCatch: (id: string, c: SaveCatch) => request<Catch>(`/catches/${id}`, { method: 'PUT', body: json(c) }),
  deleteCatch: (id: string) => request<void>(`/catches/${id}`, { method: 'DELETE' }),

  async uploadPhoto(catchId: string, uri: string) {
    const form = new FormData();
    // React Native's FormData takes a file descriptor object instead of a Blob.
    form.append('photo', { uri, name: 'catch.jpg', type: 'image/jpeg' } as unknown as Blob);
    await request<void>(`/catches/${catchId}/photo`, { method: 'POST', body: form });
  },

  /** Image source with the auth header, for <Image source={...}>. */
  photoSource: (catchId: string) => ({
    uri: `${baseUrl}/catches/${catchId}/photo`,
    headers: tokens ? { Authorization: `Bearer ${tokens.accessToken}` } : undefined,
  }),
};
