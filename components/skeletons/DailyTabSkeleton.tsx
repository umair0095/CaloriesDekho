import React from 'react';
import { View } from 'react-native';
import { Bone, BoneCard, SkeletonScreen } from './Bone';

/** Matches DailyTab: date header, flip hero (ring + macro bars), meal cards. */
export function DailyTabScreenSkeleton() {
  return (
    <SkeletonScreen>
      {/* date nav */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <Bone w={34} h={34} r={17} />
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Bone w={130} h={22} r={6} />
          <Bone w={90} h={12} r={4} />
        </View>
        <Bone w={34} h={34} r={17} />
      </View>

      {/* hero: ring + 3 macro bars */}
      <BoneCard style={{ height: 168, flexDirection: 'row', alignItems: 'center', gap: 18, borderRadius: 28, marginBottom: 22 }}>
        <Bone w={104} h={104} r={52} />
        <View style={{ flex: 1, gap: 16 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ gap: 6 }}>
              <Bone w="60%" h={12} r={4} />
              <Bone w="100%" h={8} r={4} />
            </View>
          ))}
        </View>
      </BoneCard>

      {/* meal cards */}
      {[0, 1, 2, 3].map((i) => (
        <BoneCard key={i} style={{ borderRadius: 22, marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Bone w={110} h={18} r={6} />
            <Bone w={54} h={14} r={5} />
          </View>
        </BoneCard>
      ))}
    </SkeletonScreen>
  );
}

export default DailyTabScreenSkeleton;
