import React from 'react';
import { View } from 'react-native';
import { Bone, BoneCard, BoneRow, SkeletonScreen } from './Bone';

/** In-content list placeholder — reused by AddTab while browse/search loads. */
export function AddTabListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <View>
      <Bone w={80} h={11} r={4} style={{ marginBottom: 8 }} />
      {Array.from({ length: rows }).map((_, i) => (
        <BoneRow key={i} />
      ))}
    </View>
  );
}

/** Matches AddTab: title, search, favorites row, two entry cards, recent list. */
export default function AddTabSkeleton() {
  return (
    <SkeletonScreen>
      <Bone w={130} h={24} r={7} style={{ alignSelf: 'center', marginBottom: 16 }} />
      <Bone w="100%" h={46} r={14} style={{ marginBottom: 20 }} />

      {/* favorites row */}
      <Bone w={90} h={11} r={4} style={{ marginBottom: 10 }} />
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 20 }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={{ alignItems: 'center', gap: 6 }}>
            <Bone w={56} h={56} r={28} />
            <Bone w={40} h={9} r={4} />
          </View>
        ))}
      </View>

      {/* entry cards */}
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
        {[0, 1].map((i) => (
          <BoneCard key={i} style={{ flex: 1, borderRadius: 18, gap: 10 }}>
            <Bone w={34} h={34} r={11} />
            <Bone w="80%" h={13} r={5} />
            <Bone w="60%" h={11} r={4} />
          </BoneCard>
        ))}
      </View>

      <AddTabListSkeleton rows={5} />
    </SkeletonScreen>
  );
}
