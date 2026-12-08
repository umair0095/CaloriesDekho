import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet, Modal, Image, Linking, ActivityIndicator, RefreshControl, TextInput, Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { CommunityService } from '../../services/communityService';
import { InboxService, type UnifiedInboxItem } from '../../services/inboxService';
import { submitUserFeedback } from '../../services/feedbackSubmitService';
import { useSupabaseAuth } from '../../hooks/useSupabaseAuth';
import { appAlert } from '../../lib/appAlert';
import { hapticSelection, hapticMedium } from '../../utils/haptics';
import logger from '../../utils/logger';
import type { FeaturedContent, Tip, Myth, RequestTypeOption } from '../../types';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';
import CommunityTabSkeleton from '../skeletons/CommunityTabSkeleton';
import { useCommunityContentRealtime } from '../../hooks/useCommunityContentRealtime';

// Compose message categories (rename of the design's recipient picker).
const COMPOSE_CATEGORIES: { type: RequestTypeOption; label: string; icon: string; color: string }[] = [
  { type: 'feedback', label: 'Feedback', icon: 'chatbubble-outline', color: '#5E7BB8' },
  { type: 'suggestion', label: 'Suggestion', icon: 'bulb-outline', color: '#C79A3F' },
  { type: 'request', label: 'Request', icon: 'paper-plane-outline', color: '#5F9E6E' },
  { type: 'question', label: 'Question', icon: 'help-circle-outline', color: '#8A6BB0' },
];

type CommunityTabProps = {
  inboxRealtimeSignal?: number;
  onInboxPageActiveChange?: (active: boolean) => void;
};

// ── Small offline fallbacks (server data replaces these when available) ──
const FALLBACK_TIPS: Pick<Tip, 'id' | 'title' | 'content' | 'detailedContent'>[] = [
  { id: 't1', title: 'Protein at breakfast curbs cravings later', content: 'Front-loading protein steadies appetite through the day.', detailedContent: 'Eating 20–30g of protein at breakfast blunts the hunger hormone ghrelin and keeps you fuller into the afternoon, cutting impulsive snacking.' },
  { id: 't2', title: 'Fiber-rich carbs keep you fuller, longer', content: 'Whole carbs beat refined ones for satiety.', detailedContent: 'Oats, beans, fruit and whole grains slow digestion and steady blood sugar, so you feel satisfied on fewer calories.' },
  { id: 't3', title: 'Drink water before meals', content: 'A glass 30 min before eating aids portion control.', detailedContent: 'Water fills the stomach and improves satiety cues, which can meaningfully reduce how much you eat at the meal.' },
];

const FALLBACK_MYTHS: Pick<Myth, 'id' | 'title' | 'content' | 'detailedContent'>[] = [
  { id: 'm1', title: 'Carbs after 6pm make you gain weight', content: 'Total daily intake matters, not the clock.', detailedContent: 'Weight change comes from energy balance over time. The hour you eat carbs does not, by itself, cause fat gain.' },
  { id: 'm2', title: 'Skipping meals speeds up weight loss', content: 'It usually backfires with rebound hunger.', detailedContent: 'Skipping meals often leads to overeating later. Balanced meals with protein and fiber keep intake steadier.' },
];

const POST_TINTS = ['#5F9E6E', '#C0714A', '#C79A3F', '#5E7BB8', '#BB5A4A', '#6BA07C'];
const POST_HEIGHTS = [210, 260, 180, 230, 190, 240];

type RailItem = { key: string; badge: 'TIP' | 'MYTH'; title: string; content: string; detail: string; createdAt: string };

/** Newest first, by ISO createdAt (blank/undefined sorts last). */
const byCreatedDesc = <T extends { createdAt?: string }>(a: T, b: T) =>
  (b.createdAt ?? '').localeCompare(a.createdAt ?? '');

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const s = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

function inboxIconFor(source: UnifiedInboxItem['source']): { icon: string; color: string } {
  switch (source) {
    case 'team_reply': return { icon: 'leaf-outline', color: paper.accent };
    case 'user_message': return { icon: 'chatbubble-ellipses-outline', color: paper.steps };
    default: return { icon: 'mail-outline', color: paper.sleep };
  }
}

export default function CommunityTab({ inboxRealtimeSignal = 0, onInboxPageActiveChange }: CommunityTabProps) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const s = useMemo(makeStyles, [themeName]);
  const { user: authUser } = useSupabaseAuth();
  const authUserId = authUser?.id ?? null;

  const [screen, setScreen] = useState<'feed' | 'inbox' | 'compose'>('feed');
  const [featured, setFeatured] = useState<FeaturedContent[]>([]);
  const [tips, setTips] = useState<RailItem[]>([]);
  const [myths, setMyths] = useState<RailItem[]>([]);
  const [detail, setDetail] = useState<RailItem | null>(null);
  const [videoDetail, setVideoDetail] = useState<FeaturedContent | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [inboxItems, setInboxItems] = useState<UnifiedInboxItem[]>([]);
  const [contentLoading, setContentLoading] = useState(true);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxRefreshing, setInboxRefreshing] = useState(false);
  const [composeCategory, setComposeCategory] = useState<RequestTypeOption | null>(null);
  const [composeDraft, setComposeDraft] = useState('');
  const [composeSending, setComposeSending] = useState(false);
  const [composeSent, setComposeSent] = useState(false);

  useEffect(() => { onInboxPageActiveChange?.(screen === 'inbox' || screen === 'compose'); }, [screen, onInboxPageActiveChange]);

  // Tips + myths in one rail, newest first — a freshly added entry surfaces at the front.
  const rail = useMemo<RailItem[]>(() => [...myths, ...tips].sort(byCreatedDesc), [tips, myths]);

  const colA = useMemo(() => featured.filter((_, i) => i % 2 === 0), [featured]);
  const colB = useMemo(() => featured.filter((_, i) => i % 2 === 1), [featured]);

  const loadContent = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent ?? false;
    const toRail = (badge: 'TIP' | 'MYTH') => (x: { id: string; title: string; content: string; detailedContent: string; createdAt?: string }): RailItem =>
      ({ key: x.id, badge, title: x.title, content: x.content, detail: x.detailedContent, createdAt: x.createdAt ?? '' });
    try {
      if (!silent) setContentLoading(true);
      const [f, t, m] = await Promise.allSettled([
        CommunityService.getFeatured(),
        CommunityService.getTips(),
        CommunityService.getMyths(),
      ]);
      setFeatured(f.status === 'fulfilled' && f.value.length ? f.value.slice().sort(byCreatedDesc) : []);
      const tipsData = t.status === 'fulfilled' && t.value.length ? t.value : FALLBACK_TIPS;
      const mythsData = m.status === 'fulfilled' && m.value.length ? m.value : FALLBACK_MYTHS;
      setTips(tipsData.map(toRail('TIP')));
      setMyths(mythsData.map(toRail('MYTH')));
    } catch (e) {
      logger.error('Community load:', e);
      setTips(FALLBACK_TIPS.map(toRail('TIP')));
      setMyths(FALLBACK_MYTHS.map(toRail('MYTH')));
    } finally {
      if (!silent) setContentLoading(false);
    }
  }, []);

  useEffect(() => { void loadContent(); }, [loadContent]);

  // Live-update tips / myths / featured when rows change in Supabase — no app update needed.
  useCommunityContentRealtime(() => { void loadContent({ silent: true }); });

  const refreshUnread = useCallback(async () => {
    if (!authUserId) { setUnreadCount(0); return; }
    try { setUnreadCount(await InboxService.getUnreadCount(authUserId)); } catch { /* noop */ }
  }, [authUserId]);

  useEffect(() => { void refreshUnread(); }, [refreshUnread, inboxRealtimeSignal]);

  const loadInbox = useCallback(async (refreshOnly = false) => {
    if (!authUserId) return;
    if (refreshOnly) setInboxRefreshing(true); else setInboxLoading(true);
    try {
      const { items } = await InboxService.listUnifiedInbox(authUserId, { limit: 120 });
      setInboxItems(items);
      void InboxService.markEverythingReadOnOpen(authUserId).then(refreshUnread).catch(() => {});
    } catch (e) {
      logger.error('Inbox load:', e);
    } finally {
      setInboxLoading(false);
      setInboxRefreshing(false);
    }
  }, [authUserId, refreshUnread]);

  useEffect(() => {
    if (screen === 'inbox' && authUserId) void loadInbox(true);
  }, [inboxRealtimeSignal]); // eslint-disable-line react-hooks/exhaustive-deps

  const openInbox = () => {
    void hapticSelection();
    if (!authUser) { appAlert('Sign in required', 'Please sign in to view your inbox.'); return; }
    setScreen('inbox');
    void loadInbox();
  };

  const openCompose = () => {
    void hapticSelection();
    if (!authUser) { appAlert('Sign in required', 'Please sign in to contact us.'); return; }
    setComposeCategory(null);
    setComposeDraft('');
    setComposeSent(false);
    setScreen('compose');
  };

  const composeCategoryMeta = COMPOSE_CATEGORIES.find((c) => c.type === composeCategory) ?? null;
  const composeDisabled = !composeCategory || !composeDraft.trim() || composeSending;

  const sendCompose = async () => {
    if (composeDisabled || !composeCategory || !authUserId) return;
    Keyboard.dismiss();
    setComposeSending(true);
    try {
      const label = composeCategoryMeta?.label ?? 'Message';
      const { error } = await submitUserFeedback({
        userId: authUserId,
        requestType: composeCategory,
        subject: label,
        message: composeDraft,
      });
      if (error) { appAlert('Send failed', 'Could not send your message. Please try again.'); return; }
      void hapticMedium();
      setComposeSent(true);
      void refreshUnread();
      setTimeout(() => {
        setComposeSent(false);
        setComposeCategory(null);
        setComposeDraft('');
        setScreen('inbox');
        void loadInbox(true);
      }, 900);
    } catch (e) {
      logger.error('Compose send:', e);
      appAlert('Send failed', 'Could not send your message. Please try again.');
    } finally {
      setComposeSending(false);
    }
  };

  const openPost = (item: FeaturedContent) => {
    void hapticSelection();
    setVideoDetail(item);
  };

  const watchVideo = async (item: FeaturedContent) => {
    void hapticMedium();
    setVideoDetail(null);
    const url = item.contentUrl;
    try {
      if (url && /^https:\/\//i.test(url) && (await Linking.canOpenURL(url))) await Linking.openURL(url);
      else appAlert('Unavailable', 'Could not open this video link.');
    } catch { appAlert('Unavailable', 'Could not open this video link.'); }
  };

  // ── Compose screen ──
  if (screen === 'compose') {
    return (
      <View style={[s.screen, { paddingTop: insets.top }]}>
        <View style={s.inboxHeader}>
          <TouchableOpacity onPress={() => { void hapticSelection(); setScreen('inbox'); }} style={s.backBtn} accessibilityLabel="Close">
            <Icon name="close" size={18} color={paper.text3} />
          </TouchableOpacity>
          <Text style={[s.inboxTitle, { fontFamily: ff(paperFont.serif) }]}>New message</Text>
          <TouchableOpacity
            onPress={sendCompose}
            disabled={composeDisabled}
            style={[s.sendBtn, { backgroundColor: composeDisabled ? paper.chipBg : paper.accent }]}
            accessibilityLabel="Send"
          >
            <Text style={[s.sendBtnText, { fontFamily: ff(paperFont.bodyBold), color: composeDisabled ? paper.muted3 : '#fff' }]}>Send</Text>
          </TouchableOpacity>
        </View>

        <SmoothScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 + insets.bottom }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {composeCategoryMeta ? (
            <View style={s.recipientChip}>
              <View style={[s.catDot, { backgroundColor: composeCategoryMeta.color }]}>
                <Icon name={composeCategoryMeta.icon as 'chatbubble-outline'} size={15} color="#fff" />
              </View>
              <Text style={[s.recipientName, { fontFamily: ff(paperFont.bodySemibold) }]}>{composeCategoryMeta.label}</Text>
              <TouchableOpacity onPress={() => setComposeCategory(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Icon name="close" size={14} color={paper.muted} />
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={[s.composeLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>CATEGORY</Text>
              <View style={{ gap: 8, marginBottom: 22 }}>
                {COMPOSE_CATEGORIES.map((c) => (
                  <TouchableOpacity
                    key={c.type}
                    activeOpacity={0.85}
                    onPress={() => { void hapticSelection(); setComposeCategory(c.type); }}
                    style={s.catRow}
                  >
                    <View style={[s.catDot, { backgroundColor: c.color }]}>
                      <Icon name={c.icon as 'chatbubble-outline'} size={16} color="#fff" />
                    </View>
                    <Text style={[s.catName, { fontFamily: ff(paperFont.bodySemibold) }]}>{c.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <Text style={[s.composeLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>MESSAGE</Text>
          <TextInput
            value={composeDraft}
            onChangeText={setComposeDraft}
            placeholder="Write your message..."
            placeholderTextColor={paper.muted3}
            multiline
            style={[s.composeInput, { fontFamily: ff(paperFont.body) }]}
          />

          {composeSent ? (
            <View style={s.sentBanner}>
              <Icon name="checkmark" size={18} color={paper.accent} />
              <Text style={[s.sentText, { fontFamily: ff(paperFont.bodySemibold) }]}>Message sent</Text>
            </View>
          ) : null}
        </SmoothScrollView>
      </View>
    );
  }

  // ── Inbox screen ──
  if (screen === 'inbox') {
    return (
      <View style={[s.screen, { paddingTop: insets.top }]}>
        <View style={s.inboxHeader}>
          <TouchableOpacity onPress={() => { void hapticSelection(); setScreen('feed'); void refreshUnread(); }} style={s.backBtn} accessibilityLabel="Back">
            <Icon name="chevron-back" size={18} color={paper.text3} />
          </TouchableOpacity>
          <Text style={[s.inboxTitle, { fontFamily: ff(paperFont.serif) }]}>Inbox</Text>
          <TouchableOpacity onPress={openCompose} style={s.composeBtn} accessibilityLabel="New message">
            <Icon name="create-outline" size={18} color={paper.accent} />
          </TouchableOpacity>
        </View>
        {inboxLoading ? (
          <View style={s.center}><ActivityIndicator color={paper.accent} /></View>
        ) : (
          <SmoothScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 + insets.bottom }}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={inboxRefreshing} onRefresh={() => loadInbox(true)} tintColor={paper.accent} />}
          >
            {inboxItems.length === 0 ? (
              <View style={s.inboxEmpty}>
                <Icon name="mail-open-outline" size={34} color={paper.muted3} />
                <Text style={[s.inboxEmptyText, { fontFamily: ff(paperFont.body) }]}>You're all caught up.</Text>
              </View>
            ) : inboxItems.map((it) => {
              const { icon, color } = inboxIconFor(it.source);
              return (
                <View key={it.id} style={s.inboxRow}>
                  <View style={[s.inboxAvatar, { backgroundColor: color }]}>
                    <Icon name={icon as 'mail-outline'} size={17} color="#fff" />
                    {!it.isRead ? <View style={s.inboxUnreadDot} /> : null}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={s.inboxTopLine}>
                      <Text numberOfLines={1} style={[s.inboxName, { fontFamily: ff(it.isRead ? paperFont.bodyMedium : paperFont.bodyBold) }]}>{it.title}</Text>
                      <Text style={[s.inboxTime, { fontFamily: ff(paperFont.body) }]}>{timeAgo(it.createdAt)}</Text>
                    </View>
                    <Text numberOfLines={1} style={[s.inboxPreview, { fontFamily: ff(paperFont.body) }]}>{it.body}</Text>
                  </View>
                </View>
              );
            })}
          </SmoothScrollView>
        )}
      </View>
    );
  }

  // ── Feed screen ──
  if (contentLoading && rail.length === 0 && featured.length === 0) {
    return <CommunityTabSkeleton />;
  }
  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      <View style={s.feedHeader}>
        <Text style={[s.feedTitle, { fontFamily: ff(paperFont.serif) }]}>Community</Text>
        <TouchableOpacity onPress={openInbox} style={s.inboxBtn} accessibilityLabel="Inbox">
          <Icon name="mail-outline" size={19} color={paper.text3} />
          {unreadCount > 0 ? (
            <View style={s.badge}>
              <Text style={[s.badgeText, { fontFamily: ff(paperFont.bodyBold) }]}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>

      <SmoothScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        {/* Tips & Myths rail */}
        {rail.length > 0 ? (
          <View style={{ marginBottom: 20 }}>
            <View style={s.sectionHead}>
              <Text style={[s.sectionTitle, { fontFamily: ff(paperFont.serif) }]}>Tips & myths</Text>
              <Text style={[s.swipeHint, { fontFamily: ff(paperFont.body) }]}>Swipe</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 24, paddingBottom: 4 }}>
              {rail.map((item) => {
                const isMyth = item.badge === 'MYTH';
                return (
                  <TouchableOpacity
                    key={item.key}
                    activeOpacity={0.85}
                    onPress={() => { void hapticSelection(); setDetail(item); }}
                    style={[s.tipCard, { backgroundColor: isMyth ? paper.workoutTint : paper.weightTint }]}
                  >
                    <View style={[s.tipBadge, { backgroundColor: paper.surface }]}>
                      <Text style={[s.tipBadgeText, { fontFamily: ff(paperFont.bodyBold), color: isMyth ? paper.workout : paper.accent }]}>{item.badge}</Text>
                    </View>
                    <Text numberOfLines={4} style={[s.tipTitle, { fontFamily: ff(paperFont.serif) }]}>{item.title}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Featured masonry */}
        {featured.length > 0 ? (
          <View style={{ paddingHorizontal: 24 }}>
            <Text style={[s.sectionTitle, { fontFamily: ff(paperFont.serif), marginBottom: 12 }]}>Featured</Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {[colA, colB].map((col, ci) => (
                <View key={ci} style={{ flex: 1, gap: 12 }}>
                  {col.map((post) => {
                    const gi = featured.indexOf(post);
                    const h = POST_HEIGHTS[gi % POST_HEIGHTS.length];
                    const tint = POST_TINTS[gi % POST_TINTS.length];
                    return (
                      <TouchableOpacity key={post.id} activeOpacity={0.9} onPress={() => openPost(post)}>
                        <View style={[s.postImage, { height: h, backgroundColor: tint }]}>
                          {post.thumbnailUrl ? (
                            <Image source={{ uri: post.thumbnailUrl }} style={s.postThumb} resizeMode="cover" />
                          ) : null}
                          <View style={s.postScrim} />
                          <View style={s.playBadge}>
                            <Icon name="play" size={11} color="#fff" />
                          </View>
                          <Text numberOfLines={3} style={[s.postCaption, { fontFamily: ff(paperFont.serif) }]}>{post.title}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </SmoothScrollView>

      {/* Tip / myth detail */}
      <Modal visible={detail != null} transparent animationType="slide" onRequestClose={() => setDetail(null)}>
        <View style={s.sheetBackdrop}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setDetail(null)} />
          <View style={[s.sheet, { paddingBottom: 24 + insets.bottom }]}>
            <View style={s.grabber} />
            {detail ? (
              <>
                <View style={[s.tipBadge, { alignSelf: 'flex-start', backgroundColor: detail.badge === 'MYTH' ? paper.workoutTint : paper.weightTint, marginBottom: 12 }]}>
                  <Text style={[s.tipBadgeText, { fontFamily: ff(paperFont.bodyBold), color: detail.badge === 'MYTH' ? paper.workout : paper.accent }]}>{detail.badge}</Text>
                </View>
                <Text style={[s.sheetTitle, { fontFamily: ff(paperFont.serif) }]}>{detail.title}</Text>
                <ScrollView style={{ maxHeight: 320, marginTop: 12 }} showsVerticalScrollIndicator={false}>
                  <Text style={[s.sheetBody, { fontFamily: ff(paperFont.body) }]}>{detail.detail || detail.content}</Text>
                </ScrollView>
                <TouchableOpacity style={s.sheetCta} activeOpacity={0.85} onPress={() => { void hapticMedium(); setDetail(null); }}>
                  <Text style={[s.sheetCtaText, { fontFamily: ff(paperFont.bodySemibold) }]}>Got it</Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Video detail — confirm before opening */}
      <Modal visible={videoDetail != null} transparent animationType="slide" onRequestClose={() => setVideoDetail(null)}>
        <View style={s.sheetBackdrop}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setVideoDetail(null)} />
          <View style={[s.sheet, { paddingBottom: 24 + insets.bottom }]}>
            <View style={s.grabber} />
            {videoDetail ? (
              <>
                <View style={s.videoThumb}>
                  {videoDetail.thumbnailUrl ? (
                    <Image source={{ uri: videoDetail.thumbnailUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  ) : (
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: paper.chipBg }]} />
                  )}
                  <View style={s.videoScrim} />
                  <View style={s.videoPlay}>
                    <Icon name="play" size={22} color="#fff" />
                  </View>
                </View>
                <Text style={[s.sheetTitle, { fontFamily: ff(paperFont.serif), marginTop: 16 }]}>{videoDetail.title}</Text>
                <Text style={[s.videoSub, { fontFamily: ff(paperFont.body) }]}>Opens in your video app.</Text>
                <TouchableOpacity style={s.sheetCta} activeOpacity={0.85} onPress={() => { void watchVideo(videoDetail); }}>
                  <Icon name="play" size={16} color="#fff" />
                  <Text style={[s.sheetCtaText, { fontFamily: ff(paperFont.bodySemibold) }]}>Watch video</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.videoCancel} activeOpacity={0.8} onPress={() => setVideoDetail(null)}>
                  <Text style={[s.videoCancelText, { fontFamily: ff(paperFont.bodySemibold) }]}>Cancel</Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper.pageBg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  feedHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 6, paddingBottom: 14 },
  feedTitle: { fontSize: 34, letterSpacing: -0.3, color: paper.text },
  inboxBtn: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: paper.border, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: paper.destructive, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: paper.pageBg },
  badgeText: { fontSize: 10, color: '#fff' },

  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 24, marginBottom: 12 },
  sectionTitle: { fontSize: 20, color: paper.text2 },
  swipeHint: { fontSize: 12, color: paper.muted },

  tipCard: { width: 150, height: 172, borderRadius: 20, padding: 16, justifyContent: 'space-between' },
  tipBadge: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  tipBadgeText: { fontSize: 10, letterSpacing: 0.6 },
  tipTitle: { fontSize: 17, lineHeight: 20, color: paper.text },

  postImage: { width: '100%', borderRadius: 18, overflow: 'hidden', justifyContent: 'flex-end' },
  postThumb: { ...StyleSheet.absoluteFillObject },
  postScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.18)' },
  playBadge: { position: 'absolute', top: 10, right: 10, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(20,18,15,0.55)', alignItems: 'center', justifyContent: 'center' },
  postCaption: { margin: 10, fontSize: 15, lineHeight: 18, color: '#fff', textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },

  // inbox
  inboxHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 6, paddingBottom: 16 },
  backBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.border, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  inboxTitle: { fontSize: 26, color: paper.text, flex: 1 },
  composeBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.border, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  inboxRow: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: paper.divider },
  inboxAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  inboxUnreadDot: { position: 'absolute', top: -1, right: -1, width: 11, height: 11, borderRadius: 6, backgroundColor: paper.destructive, borderWidth: 2, borderColor: paper.pageBg },
  inboxTopLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  inboxName: { fontSize: 14.5, color: paper.text2, flex: 1 },
  inboxTime: { fontSize: 11.5, color: paper.muted },
  inboxPreview: { fontSize: 13, color: paper.textValue, marginTop: 2 },
  inboxEmpty: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  inboxEmptyText: { fontSize: 14, color: paper.muted },

  // compose
  sendBtn: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8 },
  sendBtnText: { fontSize: 13.5 },
  composeLabel: { fontSize: 11, letterSpacing: 1.1, color: paper.muted2, marginBottom: 10, marginLeft: 2 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: paper.border, backgroundColor: paper.surface, borderRadius: 16, paddingVertical: 11, paddingHorizontal: 13 },
  catDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  catName: { fontSize: 14.5, color: paper.text2 },
  recipientChip: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: paper.heroCard, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 16 },
  recipientName: { fontSize: 14.5, color: paper.text2, flex: 1 },
  composeInput: { minHeight: 140, borderWidth: 1, borderColor: paper.borderStrong, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, lineHeight: 22, color: paper.text2, textAlignVertical: 'top' },
  sentBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: paper.weightTint, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, marginTop: 16 },
  sentText: { fontSize: 13.5, color: paper.accentText },

  // sheet
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(36,30,24,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: paper.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingTop: 12 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: paper.dashed, marginBottom: 16 },
  sheetTitle: { fontSize: 24, lineHeight: 28, color: paper.text },
  sheetBody: { fontSize: 15, lineHeight: 23, color: paper.textValue },
  sheetCta: { flexDirection: 'row', gap: 8, height: 52, borderRadius: 16, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  sheetCtaText: { fontSize: 15, color: '#fff' },

  // video detail
  videoThumb: { width: '100%', aspectRatio: 16 / 9, borderRadius: 18, overflow: 'hidden', backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center' },
  videoScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.22)' },
  videoPlay: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(20,18,15,0.55)', alignItems: 'center', justifyContent: 'center' },
  videoSub: { fontSize: 13, color: paper.muted, marginTop: 6 },
  videoCancel: { height: 50, borderRadius: 14, backgroundColor: paper.chipBg, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  videoCancelText: { fontSize: 15, color: paper.text3 },
});
