import React from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';

/**
 * Home / Daily screen — a faithful implementation of the calorie-home design
 * handoff (Plus Jakarta Sans, purple accent). Rendered from static mock data
 * so it matches the reference exactly; wire real data in later.
 */

const F = {
  m: 'PlusJakartaSans_500Medium',
  sb: 'PlusJakartaSans_600SemiBold',
  b: 'PlusJakartaSans_700Bold',
  xb: 'PlusJakartaSans_800ExtraBold',
} as const;

const BG = '#f4f4f6';
const INK = '#111114';

type MSName = keyof typeof MaterialIcons.glyphMap;

// ── Semicircular calorie gauge ──────────────────────────────────────────────
// 17 ticks fanning across the top of the card. The first 5 are filled (blue),
// the rest are the empty track. Angles are copied from the reference (degrees
// from vertical, negative = left). Each tick is placed by trig around a pivot
// at the bottom-centre of the 260×152 gauge box.
const GAUGE_W = 260;
const GAUGE_H = 152;
const TICK_W = 13;
const TICK_H = 34;
const PIVOT_X = GAUGE_W / 2;
const PIVOT_Y = GAUGE_H; // bottom-centre
const TICK_R = 129; // radius to the tick's centre
const TICK_ANGLES = [
  -82, -71.7, -61.4, -51.1, -40.8, -30.5, -20.2, -9.9, 0.4, 10.7, 21, 31.3,
  41.6, 51.9, 62.2, 72.5, 82.8,
];
const FILLED = 5;
const FILL_COLOR = '#a9d3f5';
const TRACK_COLOR = '#e4e4ea';

function GaugeTick({ angle, color }: { angle: number; color: string }) {
  const rad = (angle * Math.PI) / 180;
  const cx = PIVOT_X + TICK_R * Math.sin(rad);
  const cy = PIVOT_Y - TICK_R * Math.cos(rad);
  return (
    <View
      style={{
        position: 'absolute',
        left: cx - TICK_W / 2,
        top: cy - TICK_H / 2,
        width: TICK_W,
        height: TICK_H,
        borderRadius: 7,
        backgroundColor: color,
        transform: [{ rotate: `${angle}deg` }],
      }}
    />
  );
}

// ── Friends row ─────────────────────────────────────────────────────────────
type Friend = {
  initial: string;
  ring: string;
  inner: string;
  ink: string;
  name: string;
  you?: boolean;
};
const FRIENDS: Friend[] = [
  { initial: 'U', ring: '#e9d5ff', inner: '#f7ecff', ink: '#8b5cf6', name: 'You', you: true },
  { initial: 'A', ring: '#cfe4fb', inner: '#eef5fd', ink: '#5a8fc7', name: 'Ali' },
  { initial: 'Z', ring: '#f0cfe8', inner: '#fbeef8', ink: '#b4649c', name: 'Zainab' },
  { initial: 'H', ring: '#dcd0f5', inner: '#f2edfd', ink: '#7f6bb8', name: 'Hassan' },
  { initial: 'S', ring: '#f6d9a8', inner: '#fdf3e2', ink: '#c9902f', name: 'Sara' },
  { initial: 'S', ring: '#cfd8f7', inner: '#eef1fd', ink: '#6579c0', name: 'Sami' },
];

function FriendAvatar({ f }: { f: Friend }) {
  return (
    <View style={{ width: 58, alignItems: 'center' }}>
      <View
        style={{
          width: 58,
          height: 58,
          borderRadius: 29,
          padding: 2.5,
          backgroundColor: f.ring,
        }}
      >
        <View
          style={{
            flex: 1,
            borderRadius: 27,
            backgroundColor: f.inner,
            borderWidth: 2,
            borderColor: '#fff',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontFamily: F.b, fontSize: 15, color: f.ink }}>{f.initial}</Text>
        </View>
      </View>
      {f.you ? (
        <View
          style={{
            marginTop: 6,
            backgroundColor: '#a855f7',
            paddingVertical: 3,
            paddingHorizontal: 10,
            borderRadius: 999,
          }}
        >
          <Text style={{ fontFamily: F.b, fontSize: 11, color: '#fff' }}>{f.name}</Text>
        </View>
      ) : (
        <Text style={{ marginTop: 8, fontFamily: F.sb, fontSize: 12.5, color: '#2c2c33' }}>
          {f.name}
        </Text>
      )}
    </View>
  );
}

// ── Macro pill (inside the calories card) ───────────────────────────────────
function Macro({
  icon,
  bg,
  ink,
  label,
  value,
}: {
  icon: MSName;
  bg: string;
  ink: string;
  label: string;
  value: number;
}) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 12,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialIcons name={icon} size={20} color={ink} />
      </View>
      <View>
        <Text style={{ fontFamily: F.sb, fontSize: 12.5, color: '#85858f' }}>{label}</Text>
        <Text style={{ fontFamily: F.xb, fontSize: 15.5, color: INK, letterSpacing: -0.3 }}>
          {value}
          <Text style={{ fontFamily: F.sb, fontSize: 12.5, color: '#85858f' }}>/77g</Text>
        </Text>
      </View>
    </View>
  );
}

const MacroDivider = () => (
  <View style={{ width: 1, height: 34, backgroundColor: '#ececf1' }} />
);

// ── Stat card ───────────────────────────────────────────────────────────────
function StatCard({
  bg,
  icon,
  ink,
  title,
  children,
}: {
  bg: string;
  icon: MSName;
  ink: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ width: 148, backgroundColor: bg, borderRadius: 20, padding: 16 }}>
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 19,
          backgroundColor: 'rgba(255,255,255,0.65)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialIcons name={icon} size={21} color={ink} />
      </View>
      <Text style={{ fontFamily: F.xb, fontSize: 15.5, color: ink, marginTop: 26, letterSpacing: -0.3 }}>
        {title}
      </Text>
      <View style={{ marginTop: 4 }}>{children}</View>
    </View>
  );
}

// ── Meal row ────────────────────────────────────────────────────────────────
function MealRow({
  icon,
  title,
  sub,
  kcal,
}: {
  icon: MSName;
  title: string;
  sub: string;
  kcal: number;
}) {
  return (
    <View
      style={{
        backgroundColor: '#fff',
        borderRadius: 20,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
      }}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 16,
          backgroundColor: '#f1f1f5',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialIcons name={icon} size={24} color="#9a9aa4" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.b, fontSize: 15, color: INK, letterSpacing: -0.2 }}>{title}</Text>
        <Text style={{ fontFamily: F.m, fontSize: 12.5, color: '#85858f', marginTop: 2 }}>{sub}</Text>
      </View>
      <Text style={{ fontFamily: F.xb, fontSize: 15, color: INK, letterSpacing: -0.3 }}>
        {kcal}
        <Text style={{ fontFamily: F.sb, fontSize: 11.5, color: '#85858f' }}> kcal</Text>
      </Text>
    </View>
  );
}

// ── Bottom tab item ─────────────────────────────────────────────────────────
function TabItem({ icon, label, active }: { icon: MSName; label: string; active?: boolean }) {
  const color = active ? INK : '#a8a8b2';
  return (
    <View style={{ width: 56, alignItems: 'center', gap: 3 }}>
      <MaterialIcons name={icon} size={22} color={color} />
      <Text style={{ fontFamily: active ? F.b : F.sb, fontSize: 10.5, color }}>{label}</Text>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
interface HomeScreenDesignProps {
  greetingName?: string;
  streakDays?: number;
  remaining?: number;
  showFriends?: boolean;
}

export default function HomeScreenDesign({
  greetingName = 'Umair',
  streakDays = 23,
  remaining = 750,
  showFriends = true,
}: HomeScreenDesignProps) {
  const [fontsReady] = useFonts({
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  if (!fontsReady) return <View style={{ flex: 1, backgroundColor: BG }} />;

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 130 }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              paddingHorizontal: 20,
              paddingTop: 10,
            }}
          >
            <Pressable
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: '#fff',
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: '#111114',
                shadowOpacity: 0.06,
                shadowOffset: { width: 0, height: 1 },
                shadowRadius: 3,
                elevation: 1,
              }}
            >
              <MaterialIcons name="chevron-left" size={22} color={INK} />
            </Pressable>

            <View style={{ alignItems: 'center', marginTop: -2 }}>
              <Text style={{ fontFamily: F.m, fontSize: 14, color: '#4b4b55' }}>Good morning,</Text>
              <Text style={{ fontFamily: F.xb, fontSize: 22, color: INK, letterSpacing: -0.5, marginTop: 2 }}>
                {greetingName}
              </Text>
            </View>

            <View style={{ minWidth: 52, alignItems: 'center', paddingTop: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <MaterialIcons name="local-fire-department" size={20} color="#f97316" />
                <Text style={{ fontFamily: F.xb, fontSize: 20, color: INK, letterSpacing: -0.4 }}>
                  {streakDays}
                </Text>
              </View>
              <Text style={{ fontFamily: F.b, fontSize: 9.5, color: '#85858f', marginTop: 1 }}>
                Day streak
              </Text>
            </View>
          </View>

          {/* Friends */}
          {showFriends ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 4 }}
              style={{ marginTop: 4 }}
            >
              {FRIENDS.map((f, i) => (
                <FriendAvatar key={i} f={f} />
              ))}
            </ScrollView>
          ) : null}

          {/* Search + map */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingHorizontal: 20,
              paddingTop: 16,
            }}
          >
            <View
              style={{
                flex: 1,
                height: 52,
                borderRadius: 26,
                backgroundColor: '#e8e8ed',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingHorizontal: 18,
              }}
            >
              <MaterialIcons name="search" size={20} color="#6b6b76" />
              <Text
                numberOfLines={1}
                style={{ fontFamily: F.m, fontSize: 14.5, color: '#85858f', flex: 1 }}
              >
                Search for a restaurant near you
              </Text>
            </View>
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 16,
                backgroundColor: '#fff',
                borderWidth: 1.5,
                borderColor: '#e4d7f7',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MaterialIcons name="map" size={25} color="#9b8ec4" />
              <MaterialIcons
                name="location-on"
                size={17}
                color="#a855f7"
                style={{ position: 'absolute', right: 7, bottom: 6 }}
              />
            </View>
          </View>

          {/* Calories card */}
          <View
            style={{
              marginHorizontal: 20,
              marginTop: 18,
              backgroundColor: '#fff',
              borderRadius: 26,
              paddingHorizontal: 20,
              paddingTop: 22,
              paddingBottom: 18,
            }}
          >
            <Text style={{ fontFamily: F.xb, fontSize: 22, color: INK, letterSpacing: -0.5 }}>
              Calories
            </Text>

            <View style={{ width: GAUGE_W, height: GAUGE_H, marginTop: 22, alignSelf: 'center' }}>
              {TICK_ANGLES.map((a, i) => (
                <GaugeTick key={i} angle={a} color={i < FILLED ? FILL_COLOR : TRACK_COLOR} />
              ))}
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'center' }}>
                <MaterialIcons name="local-fire-department" size={24} color="#f97316" />
                <Text style={{ fontFamily: F.xb, fontSize: 40, color: INK, letterSpacing: -1.5, lineHeight: 42 }}>
                  {remaining}
                </Text>
                <Text style={{ fontFamily: F.m, fontSize: 15, color: '#75757f', marginTop: 2 }}>
                  Remaining
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 20 }}>
              <Macro icon="egg-alt" bg="#fdeee0" ink="#e07b39" label="Protein" value={40} />
              <MacroDivider />
              <Macro icon="bakery-dining" bg="#e6eefc" ink="#3b6fd4" label="Carbs" value={40} />
              <MacroDivider />
              <Macro icon="water-drop" bg="#e3f4e8" ink="#2f9e5a" label="Fat" value={40} />
            </View>
          </View>

          {/* Stat cards */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingTop: 16 }}
          >
            <StatCard bg="#fdeec2" icon="directions-walk" ink="#a06d13" title="Steps">
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
                <Text style={{ fontFamily: F.xb, fontSize: 19, color: INK, letterSpacing: -0.5 }}>2,717</Text>
                <Text style={{ fontFamily: F.sb, fontSize: 11.5, color: '#6f6f79' }}>
                  28<Text style={{ fontSize: 9.5 }}>%</Text> Goal
                </Text>
              </View>
            </StatCard>
            <StatCard bg="#ecd4f4" icon="bedtime" ink="#8b3fc0" title="Sleep">
              <Text style={{ fontFamily: F.xb, fontSize: 19, color: INK, letterSpacing: -0.5 }}>
                8h 40<Text style={{ fontSize: 13 }}>m</Text>
              </Text>
            </StatCard>
            <StatCard bg="#d5eb8b" icon="fitness-center" ink="#5d8b18" title="Workout">
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
                <Text style={{ fontFamily: F.xb, fontSize: 19, color: INK, letterSpacing: -0.5 }}>
                  45<Text style={{ fontSize: 13 }}>m</Text>
                </Text>
                <Text style={{ fontFamily: F.sb, fontSize: 11.5, color: '#6f6f79' }}>312 kcal</Text>
              </View>
            </StatCard>
            <StatCard bg="#cfe4fb" icon="monitor-weight" ink="#2f6bb3" title="Weight">
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
                <Text style={{ fontFamily: F.xb, fontSize: 19, color: INK, letterSpacing: -0.5 }}>
                  74.2<Text style={{ fontSize: 13 }}>kg</Text>
                </Text>
                <Text style={{ fontFamily: F.sb, fontSize: 11.5, color: '#6f6f79' }}>−0.4</Text>
              </View>
            </StatCard>
          </ScrollView>

          {/* Daily meals */}
          <View style={{ paddingHorizontal: 20, paddingTop: 26 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontFamily: F.xb, fontSize: 23, color: INK, letterSpacing: -0.6 }}>
                Daily meals
              </Text>
              <MaterialIcons name="info" size={18} color="#b6b6c0" />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6 }}
              style={{ marginTop: 14 }}
            >
              <View
                style={{
                  backgroundColor: INK,
                  paddingVertical: 10,
                  paddingHorizontal: 18,
                  borderRadius: 999,
                }}
              >
                <Text style={{ fontFamily: F.b, fontSize: 13.5, color: '#fff' }}>All meals</Text>
              </View>
              {['Breakfast', 'Lunch', 'Dinner', 'Snacks'].map((t) => (
                <View key={t} style={{ paddingVertical: 10, paddingHorizontal: 12 }}>
                  <Text style={{ fontFamily: F.sb, fontSize: 13.5, color: '#9a9aa4' }}>{t}</Text>
                </View>
              ))}
            </ScrollView>

            <View style={{ gap: 10, marginTop: 14 }}>
              <MealRow icon="breakfast-dining" title="Oats & berries" sub="Breakfast · 8:20 AM" kcal={320} />
              <MealRow icon="lunch-dining" title="Chicken bowl" sub="Lunch · 1:05 PM" kcal={610} />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Floating bottom tab bar */}
      <View
        style={{
          position: 'absolute',
          left: 20,
          right: 20,
          bottom: 26,
          height: 68,
          borderRadius: 34,
          backgroundColor: '#fff',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 18,
          shadowColor: '#111114',
          shadowOpacity: 0.16,
          shadowOffset: { width: 0, height: 10 },
          shadowRadius: 30,
          elevation: 12,
        }}
      >
        <TabItem icon="today" label="Daily" active />
        <TabItem icon="show-chart" label="Progress" />
        <View style={{ width: 60, alignItems: 'center' }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: '#a855f7',
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: -34,
              borderWidth: 4,
              borderColor: BG,
              shadowColor: '#a855f7',
              shadowOpacity: 0.4,
              shadowOffset: { width: 0, height: 8 },
              shadowRadius: 18,
              elevation: 8,
            }}
          >
            <MaterialIcons name="add" size={28} color="#fff" />
          </View>
        </View>
        <TabItem icon="groups" label="Community" />
        <TabItem icon="person" label="Account" />
      </View>
    </View>
  );
}
