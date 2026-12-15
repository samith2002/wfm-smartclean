import Constants from 'expo-constants';

const API_PORT = 8080;

/**
 * Base URL of the WFM API.
 * Set EXPO_PUBLIC_API_URL for deployed environments. In development it falls back to the
 * machine running the Expo dev server, which both emulators and real phones can reach.
 */
export function getApiBaseUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return explicit.replace(/\/+$/, '');

  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
  if (devHost) return `http://${devHost}:${API_PORT}`;

  throw new Error('EXPO_PUBLIC_API_URL is not set and no development host was detected.');
}

/**
 * Shared key the deployed API expects. It ships inside the app, so it only keeps casual
 * traffic out; it is not a substitute for user sign-in.
 */
export function getApiKey(): string | null {
  return process.env.EXPO_PUBLIC_API_KEY || null;
}
