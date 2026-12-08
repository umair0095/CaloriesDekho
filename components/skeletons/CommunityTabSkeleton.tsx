import React from 'react';
import { View } from 'react-native';
import { Bone, SkeletonScreen } from './Bone';

const HEIGHTS_A = [210, 180, 240];
const HEIGHTS_B = [260, 230, 190];

/** Matches CommunityTab feed: header + inbox button, Tips & myths rail, For-you masonry. */
export default function CommunityTabSkeleton() {
  return (
    <SkeletonScreen padded={false}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, marginBottom: 22 }}>
        <Bone w={170} h={30} r={8} />
        <Bone w={42} h={42} r={21} />
      </View>

      {/* tips & myths rail */}
      <Bone w={130} h={20} r={6} style={{ marginLeft: 24, marginBottom: 12 }} />
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 24, marginBottom: 24 }}>
        {[0, 1, 2].map((i) => (
          <Bone key={i} w={150} h={172} r={20} />
        ))}
      </View>

      {/* for you masonry */}
      <Bone w={90} h={20} r={6} style={{ marginLeft: 24, marginBottom: 12 }} />
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 24 }}>
        {[HEIGHTS_A, HEIGHTS_B].map((col, ci) => (
          <View key={ci} style={{ flex: 1, gap: 12 }}>
            {col.map((h, i) => (
              <View key={i} style={{ gap: 8 }}>
                <Bone w="100%" h={h} r={18} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Bone w={20} h={20} r={10} />
                  <Bone w="55%" h={11} r={4} />
                </View>
              </View>
            ))}
          </View>
        ))}
      </View>
    </SkeletonScreen>
  );
}
