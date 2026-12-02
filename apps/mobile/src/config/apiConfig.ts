import Constants from 'expo-constants';
import { Platform } from 'react-native';

function inferDefaultApiUrl(): string {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:4000`;
    }
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000';
  }
  return 'http://localhost:4000';
}

export interface ApiSettings {
  baseUrl: string;
  token: string;
}

let currentSettings: ApiSettings = {
  baseUrl: inferDefaultApiUrl(),
  token: 'dev-local-secret-token',
};

const listeners = new Set<() => void>();

export function getApiSettings(): ApiSettings {
  return currentSettings;
}

export function updateApiSettings(next: Partial<ApiSettings>): ApiSettings {
  currentSettings = {
    baseUrl: (next.baseUrl ?? currentSettings.baseUrl).replace(/\/+$/, ''),
    token: (next.token ?? currentSettings.token).trim(),
  };
  for (const listener of listeners) {
    listener();
  }
  return currentSettings;
}

export function subscribeApiSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

