import React from 'react';
import { View } from 'react-native';
import { Bone, BoneCard, SkeletonScreen } from './Bone';

/** Matches AccountTab: title, dark profile card, streak, stat tiles, grouped list cards. */
export default function AccountTabSkeleton() {
  return (
    <SkeletonScreen>
      <Bone w={150} h={30} r={8} style={{ marginBottom: 20 }} />

      {/* dark profile card */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 15, backgroundColor: '#2B241D', borderRadius: 24, padding: 20, marginBottom: 14 }}>
        <Bone w={60} h={60} r={30} />
        <View style={{ flex: 1, gap: 6 }}>
          <Bone w="55%" h={20} r={6} />
          <Bone w="75%" h={12} r={4} />
        </View>
        <Bone w={56} h={34} r={11} />
      </View>

      {/* streak card */}
      <BoneCard style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 30 }}>
        <Bone w={40} h={34} r={8} />
        <View style={{ flex: 1, gap: 6 }}>
          <Bone w="45%" h={14} r={5} />
          <Bone w="70%" h={12} r={4} />
        </View>
        <Bone w={70} h={10} r={5} />
      </BoneCard>

      {/* health profile header + stat tiles */}
      <Bone w={140} h={20} r={6} style={{ marginBottom: 12 }} />
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 22 }}>
        {[0, 1, 2].map((i) => (
          <BoneCard key={i} style={{ flex: 1, height: 88, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Bone w={44} h={26} r={7} />
            <Bone w={34} h={10} r={4} />
          </BoneCard>
        ))}
      </View>

      {/* grouped list cards */}
      {[3, 4].map((count, c) => (
        <View key={c}>
          <Bone w={90} h={11} r={4} style={{ marginBottom: 8, marginLeft: 2 }} />
          <BoneCard style={{ padding: 0, marginBottom: 16 }}>
            {Array.from({ length: count }).map((_, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 15 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <Bone w={30} h={30} r={9} />
                  <Bone w={90} h={13} r={5} />
                </View>
                <Bone w={60} h={13} r={5} />
              </View>
            ))}
          </BoneCard>
        </View>
      ))}
    </SkeletonScreen>
  );
}
