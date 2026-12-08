// lib/supabase.ts
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import 'react-native-url-polyfill/auto';
import logger from '../utils/logger';

/** iOS SecureStore limit is 2048 bytes per value; chunk large auth sessions across keys. */
const SECURE_VALUE_MAX_BYTES = 1900;
const CHUNK_META_SUFFIX = '__chunks';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  if (__DEV__) {
    logger.error(
      'Missing Supabase environment variables. Please add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to your .env file.'
    );
  }
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

async function clearChunks(key: string): Promise<void> {
  const countRaw = await SecureStore.getItemAsync(`${key}${CHUNK_META_SUFFIX}`).catch(() => null);
  if (!countRaw) return;
  const count = Number(countRaw);
  if (!Number.isFinite(count) || count <= 0) return;
  await Promise.all(
    Array.from({ length: count }, (_, i) =>
      SecureStore.deleteItemAsync(`${key}__chunk_${i}`).catch(() => {})
    )
  );
  await SecureStore.deleteItemAsync(`${key}${CHUNK_META_SUFFIX}`).catch(() => {});
}

/**
 * Supabase-compatible storage adapter backed by expo-secure-store only.
 * Large session JSON is split into fixed-size chunks (no AsyncStorage fallback).
 */
const ExpoSecureStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const chunkCountRaw = await SecureStore.getItemAsync(`${key}${CHUNK_META_SUFFIX}`);
      if (chunkCountRaw) {
        const chunkCount = Number(chunkCountRaw);
        if (!Number.isFinite(chunkCount) || chunkCount <= 0) return null;
        const parts: string[] = [];
        for (let i = 0; i < chunkCount; i++) {
          const part = await SecureStore.getItemAsync(`${key}__chunk_${i}`);
          if (part == null) return null;
          parts.push(part);
        }
        return parts.join('');
      }
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      if (byteLength(value) <= SECURE_VALUE_MAX_BYTES) {
        await clearChunks(key);
        await SecureStore.setItemAsync(key, value);
        return;
      }

      await SecureStore.deleteItemAsync(key).catch(() => {});
      await clearChunks(key);

      const chunks: string[] = [];
      let cursor = 0;
      while (cursor < value.length) {
        let end = cursor + SECURE_VALUE_MAX_BYTES;
        if (end < value.length) {
          while (end > cursor && byteLength(value.slice(cursor, end)) > SECURE_VALUE_MAX_BYTES) {
            end -= 1;
          }
        } else {
          end = value.length;
        }
        chunks.push(value.slice(cursor, end));
        cursor = end;
      }

      await SecureStore.setItemAsync(`${key}${CHUNK_META_SUFFIX}`, String(chunks.length));
      await Promise.all(
        chunks.map((chunk, i) => SecureStore.setItemAsync(`${key}__chunk_${i}`, chunk))
      );
    } catch (e) {
      logger.warn('SecureStore.setItem failed (non-fatal):', e);
    }
  },
  async removeItem(key: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(key).catch(() => {});
      await clearChunks(key);
    } catch {
      // ignore — key may not exist
    }
  },
};

const authConfig = {
  storage: ExpoSecureStorage,
  autoRefreshToken: true,
  persistSession: true,
  detectSessionInUrl: false,
};

const globalConfig = {
  headers: { 'X-Client-Info': 'caloriesdekho-app' },
};

const createSupabaseClient = () => {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    if (__DEV__) {
      logger.warn('Creating Supabase client with placeholder values. Set env vars for real data.');
      return createClient('https://placeholder.supabase.co', 'placeholder-key', {
        auth: authConfig,
        global: globalConfig,
      });
    }
    throw new Error(
      'CaloriesDekho is misconfigured. Missing Supabase environment variables. Please reinstall or contact support.'
    );
  }

  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: authConfig,
    global: globalConfig,
  });
};

export const supabase = createSupabaseClient();
