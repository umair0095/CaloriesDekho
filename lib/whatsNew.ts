import AsyncStorage from '@react-native-async-storage/async-storage';

export interface ChangelogEntry {
  /** Monotonic version key — bump this when you add a new entry. */
  version: string;
  date: string; // human label, e.g. "August 2026"
  title: string;
  items: string[];
}

/**
 * What's-new changelog. Newest entry FIRST. Bump the top entry's `version`
 * whenever you ship something worth announcing — the app shows it once.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '2026.08',
    date: 'August 2026',
    title: 'Smarter numbers & reminders',
    items: [
      'Your real TDEE: we now check your weight trend against what you eat and tell you your actual maintenance calories.',
      'Notifications hub: meal reminders, a weekly overview, and a chai-time reminder you can set.',
      'Body fat now powers your BMR (Katch-McArdle) everywhere.',
      'Search across tips, myths and posts in Community.',
    ],
  },
];

const SEEN_KEY = 'whatsnew:lastSeenVersion';

/** The most recent changelog entry, or null if the log is empty. */
export function latestChangelog(): ChangelogEntry | null {
  return CHANGELOG.length > 0 ? CHANGELOG[0] : null;
}

/** True when the newest entry hasn't been seen yet on this device. */
export async function hasUnseenWhatsNew(): Promise<boolean> {
  const latest = latestChangelog();
  if (!latest) return false;
  try {
    const seen = await AsyncStorage.getItem(SEEN_KEY);
    return seen !== latest.version;
  } catch {
    return false;
  }
}

/** Mark the newest entry as seen so it won't auto-open again. */
export async function markWhatsNewSeen(): Promise<void> {
  const latest = latestChangelog();
  if (!latest) return;
  try {
    await AsyncStorage.setItem(SEEN_KEY, latest.version);
  } catch {
    /* non-fatal */
  }
}
