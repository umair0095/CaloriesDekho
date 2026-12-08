import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { getFeaturedTableName, getMythsTableName, getTipsTableName } from '../lib/communityContentTables';
import { isMissingTableError } from '../lib/supabaseErrors';
import { isOnline } from './connectivityService';

export type ContentType = 'featured' | 'tip' | 'myth';

type ContentSeenMap = Record<ContentType, string[]>;

const LOCAL_CONTENT_SEEN_KEY = 'content_seen_local_v1';

const EMPTY_SEEN: ContentSeenMap = { featured: [], tip: [], myth: [] };

async function contentTable(contentType: ContentType): Promise<string> {
  if (contentType === 'featured') return getFeaturedTableName();
  if (contentType === 'tip') return getTipsTableName();
  return getMythsTableName();
}

async function readLocalContentSeen(): Promise<ContentSeenMap> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_CONTENT_SEEN_KEY);
    if (!raw) return { ...EMPTY_SEEN };
    const parsed = JSON.parse(raw) as Partial<ContentSeenMap>;
    return { ...EMPTY_SEEN, ...parsed };
  } catch {
    return { ...EMPTY_SEEN };
  }
}

async function writeLocalContentSeen(contentSeen: ContentSeenMap): Promise<void> {
  await AsyncStorage.setItem(LOCAL_CONTENT_SEEN_KEY, JSON.stringify(contentSeen));
}

async function appendLocalSeen(contentType: ContentType, contentId: string): Promise<void> {
  const local = await readLocalContentSeen();
  if (!local[contentType].includes(contentId)) {
    local[contentType] = [...local[contentType], contentId];
    await writeLocalContentSeen(local);
  }
}

async function readContentSeen(userId: string): Promise<ContentSeenMap> {
  const { data } = await supabase
    .from('personal_profile')
    .select('content_seen')
    .eq('id', userId)
    .single();

  if (!data?.content_seen) return { ...EMPTY_SEEN };

  return { ...EMPTY_SEEN, ...(data.content_seen as Partial<ContentSeenMap>) };
}

async function writeContentSeen(userId: string, contentSeen: ContentSeenMap): Promise<void> {
  await supabase
    .from('personal_profile')
    .update({ content_seen: contentSeen })
    .eq('id', userId);
}

export class ContentSeenService {
  static async hasUnseenContent(userId: string, contentType: ContentType): Promise<boolean> {
    if (!isOnline()) return false;
    const table = await contentTable(contentType);
    const { count: totalCount, error } = await supabase
      .from(table)
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true);

    if (isMissingTableError(error)) return false;

    const seen = await ContentSeenService.getSeenIds(userId, contentType);
    return (totalCount ?? 0) > seen.size;
  }

  /** Persists locally always; syncs to profile when `userId` is set. */
  static async markAsSeen(
    userId: string | null,
    contentType: ContentType,
    contentId: string,
  ): Promise<void> {
    await appendLocalSeen(contentType, contentId);
    // Server sync only when online; the local mark above always persists.
    if (!userId || !isOnline()) return;

    const contentSeen = await readContentSeen(userId);
    if (!contentSeen[contentType].includes(contentId)) {
      contentSeen[contentType] = [...contentSeen[contentType], contentId];
      await writeContentSeen(userId, contentSeen);
    }
  }

  static async markAllAsSeen(userId: string, contentType: ContentType): Promise<void> {
    if (!isOnline()) return;
    const table = await contentTable(contentType);
    const { data: items } = await supabase.from(table).select('id').eq('is_active', true);

    if (!items || items.length === 0) return;

    const contentSeen = await readContentSeen(userId);
    contentSeen[contentType] = items.map((item) => item.id);
    await writeContentSeen(userId, contentSeen);

    const local = await readLocalContentSeen();
    local[contentType] = [...new Set([...local[contentType], ...contentSeen[contentType]])];
    await writeLocalContentSeen(local);
  }

  /** Merges device-local seen ids with profile when logged in. */
  static async getSeenIds(userId: string | null, contentType: ContentType): Promise<Set<string>> {
    const local = await readLocalContentSeen();
    const ids = new Set(local[contentType]);
    if (!userId || !isOnline()) return ids;

    const contentSeen = await readContentSeen(userId);
    for (const id of contentSeen[contentType]) ids.add(id);
    return ids;
  }
}
