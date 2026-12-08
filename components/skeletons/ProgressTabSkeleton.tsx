import React from 'react';
import { View } from 'react-native';
import { Bone, BoneCard, SkeletonScreen } from './Bone';

/** Matches ProgressTab: header + week nav, calorie chart hero, weight-goal bar,
 *  averages card, and the 2×2 daily-log tile grid. */
export default function ProgressTabSkeleton() {
  return (
    <SkeletonScreen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
        <Bone w={150} h={30} r={8} />
        <Bone w={150} h={38} r={19} />
      </View>

      {/* calorie chart hero */}
      <BoneCard style={{ borderRadius: 28, marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
          <Bone w={100} h={12} r={4} />
          <Bone w={60} h={20} r={5} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 9, height: 136 }}>
          {[71, 46, 90, 101, 79, 122, 79].map((h, i) => (
            <View key={i} style={{ flex: 1 }}>
              <Bone w="100%" h={h} r={6} />
            </View>
          ))}
        </View>
      </BoneCard>

      {/* weight goal bar */}
      <BoneCard style={{ marginBottom: 28 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          <Bone w={90} h={12} r={4} />
          <Bone w={120} h={13} r={4} />
        </View>
        <Bone w="100%" h={9} r={5} />
      </BoneCard>

      {/* averages card */}
      <BoneCard style={{ borderRadius: 22, marginBottom: 30, gap: 18 }}>
        <View style={{ flexDirection: 'row', gap: 20 }}>
          {[0, 1].map((i) => (
            <View key={i} style={{ flex: 1, gap: 8 }}>
              <Bone w="70%" h={11} r={4} />
              <Bone w="50%" h={30} r={7} />
            </View>
          ))}
        </View>
        <Bone w="100%" h={14} r={5} />
      </BoneCard>

      {/* daily-log tiles */}
      <Bone w={140} h={22} r={6} style={{ marginBottom: 14 }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {[0, 1, 2, 3].map((i) => (
          <BoneCard key={i} style={{ width: '47%', borderRadius: 18, gap: 14 }}>
            <Bone w={40} h={40} r={12} />
            <View style={{ gap: 4 }}>
              <Bone w="70%" h={22} r={6} />
              <Bone w="50%" h={12} r={4} />
            </View>
          </BoneCard>
        ))}
      </View>
    </SkeletonScreen>
  );
}
