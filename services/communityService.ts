import { supabase } from '../lib/supabase';
import { VALIDATION } from '../constants/validation';
import { sanitizeForDatabaseText, sanitizeText } from '../utils/sanitize';
import { submitFeedbackViaEdge } from './edgeApiService';
import {
  getFeaturedTableName,
  getTipsTableName,
  getMythsTableName,
  refreshCommunityTableCache,
} from '../lib/communityContentTables';
import { isMissingTableError } from '../lib/supabaseErrors';
import type { FeaturedContent, Tip, Myth, Feedback, RequestTypeOption } from '../types';

async function selectActiveRows(table: string) {
  return supabase
    .from(table)
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(50);
}

async function queryCommunityTable(resolveTable: () => Promise<string>) {
  let table = await resolveTable();
  let result = await selectActiveRows(table);
  if (isMissingTableError(result.error)) {
    await refreshCommunityTableCache();
    table = await resolveTable();
    result = await selectActiveRows(table);
  }
  return result;
}

function getYoutubeThumbnailFromUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const shortsMatch = url.match(/youtube\.com\/shorts\/([^?&/]+)/);
    if (shortsMatch && shortsMatch[1]) {
      return `https://img.youtube.com/vi/${shortsMatch[1]}/hqdefault.jpg`;
    }
    const watchMatch = url.match(/[?&]v=([^&]+)/);
    if (watchMatch && watchMatch[1]) {
      return `https://img.youtube.com/vi/${watchMatch[1]}/hqdefault.jpg`;
    }
    return null;
  } catch {
    return null;
  }
}

export class CommunityService {
  static async getFeatured(): Promise<FeaturedContent[]> {
    const { data, error } = await queryCommunityTable(getFeaturedTableName);
    if (isMissingTableError(error)) return [];
    if (error) throw error;
    return (data || []).map((row: any) => {
      const contentUrl: string | undefined = row.content_url ?? undefined;
      const thumbnailUrl: string =
        row.thumbnail_url ||
        getYoutubeThumbnailFromUrl(contentUrl) ||
        '';

      return {
        id: row.id,
        title: row.title,
        contentUrl,
        thumbnailUrl,
        description: row.description,
        displayOrder: row.display_order,
        isActive: row.is_active,
        createdAt: row.created_at,
      };
    });
  }

  static async getTips(): Promise<Tip[]> {
    const { data, error } = await queryCommunityTable(getTipsTableName);
    if (isMissingTableError(error)) return [];
    if (error) throw error;
    return (data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      content: row.content,
      detailedContent: row.detailed_content,
      displayOrder: row.display_order,
      isActive: row.is_active,
      createdAt: row.created_at,
    }));
  }

  static async getMyths(): Promise<Myth[]> {
    const { data, error } = await queryCommunityTable(getMythsTableName);
    if (isMissingTableError(error)) return [];
    if (error) throw error;
    return (data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      content: row.content,
      detailedContent: row.detailed_content,
      displayOrder: row.display_order,
      isActive: row.is_active,
      createdAt: row.created_at,
    }));
  }

  static async getFeaturedTips(): Promise<Tip[]> {
    const table = await getTipsTableName();
    let { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(5);

    if (isMissingTableError(error)) return [];
    if (error) throw error;
    return (data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      content: row.content,
      detailedContent: row.detailed_content,
      displayOrder: row.display_order,
      isActive: row.is_active,
      createdAt: row.created_at,
    }));
  }

  static async submitRequest(
    userId: string,
    request: { type: RequestTypeOption; subject: string; message: string },
  ): Promise<Feedback> {
    const subject = sanitizeText(request.subject, VALIDATION.subject.maxLength);
    const message = sanitizeForDatabaseText(request.message, VALIDATION.message.maxLength);
    const { error } = await submitFeedbackViaEdge({
      requestType: request.type,
      subject,
      message,
    });
    if (error) throw error;

    const { data, error: fetchErr } = await supabase
      .from('user_feedback')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchErr || !data) {
      return {
        id: 'pending',
        userId,
        type: request.type,
        subject,
        message,
        createdAt: new Date().toISOString(),
      };
    }

    return {
      id: data.id,
      userId: data.user_id,
      type: data.request_type,
      subject: data.subject,
      message: data.message,
      createdAt: data.created_at,
    };
  }

  static async getUserRequests(userId: string): Promise<Feedback[]> {
    const { data, error } = await supabase
      .from('user_feedback')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []).map((row: any) => ({
      id: row.id,
      userId: row.user_id,
      type: row.request_type,
      subject: row.subject,
      message: row.message,
      createdAt: row.created_at,
    }));
  }
}
