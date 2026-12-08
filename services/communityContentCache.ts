import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FeaturedContent, Myth, Tip } from '../types';

const STORAGE_KEY = 'caloriesdekho_community_content_v1';

export interface CachedCommunityPayload {
  featured: FeaturedContent[];
  tips: Tip[];
  myths: Myth[];
  savedAt: number;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function parsePayload(raw: string | null): CachedCommunityPayload | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as unknown;
    if (!isRecord(o)) return null;
    const { featured, tips, myths, savedAt } = o;
    if (!Array.isArray(featured) || !Array.isArray(tips) || !Array.isArray(myths)) return null;
    if (typeof savedAt !== 'number' || !Number.isFinite(savedAt)) return null;
    return {
      featured: featured as FeaturedContent[],
      tips: tips as Tip[],
      myths: myths as Myth[],
      savedAt,
    };
  } catch {
    return null;
  }
}

/** True if cache has at least one section worth showing while revalidating. */
export function hasHydratableCommunityCache(c: CachedCommunityPayload | null): boolean {
  return !!c && (c.featured.length > 0 || c.tips.length > 0 || c.myths.length > 0);
}

export const CommunityContentCache = {
  async read(): Promise<CachedCommunityPayload | null> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      return parsePayload(raw);
    } catch {
      return null;
    }
  },

  async write(payload: Omit<CachedCommunityPayload, 'savedAt'>): Promise<void> {
    try {
      const body: CachedCommunityPayload = {
        ...payload,
        savedAt: Date.now(),
      };
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(body));
    } catch {
      /* non-fatal */
    }
  },
};
