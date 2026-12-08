import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import Icon from '../../components/Icon';
import CenteredModalCard from '../../components/ui/CenteredModalCard';

interface InfoTooltipProps {
  title: string;
  content: string;
}

export default function InfoTooltip({ title, content }: InfoTooltipProps) {
  const { colors, commonStyles } = useTheme();
  const [isVisible, setIsVisible] = useState(false);

  return (
    <>
      <TouchableOpacity
        onPress={() => setIsVisible(true)}
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          backgroundColor: colors.primaryMuted,
          borderWidth: 1,
          borderColor: colors.primary + '33',
          alignItems: 'center',
          justifyContent: 'center',
          marginLeft: 8,
        }}
      >
        <Icon name="information-outline" size={16} color={colors.primary} />
      </TouchableOpacity>

      <CenteredModalCard visible={isVisible} onClose={() => setIsVisible(false)}>
        <View
          style={{
            backgroundColor: colors.background,
            borderRadius: 24,
            padding: 22,
            maxWidth: 400,
            width: '100%',
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
            <Icon name="information-circle-outline" size={28} color={colors.primary} />
            <Text style={[commonStyles.h3, { marginLeft: 12, marginBottom: 0 }]}>{title}</Text>
          </View>

          <Text style={[commonStyles.text, { lineHeight: 23, marginBottom: 18, color: colors.textSecondary }]}>{content}</Text>

          <TouchableOpacity
            onPress={() => setIsVisible(false)}
            style={{
              backgroundColor: colors.primary,
              paddingVertical: 14,
              paddingHorizontal: 24,
              borderRadius: 16,
              alignItems: 'center',
            }}
          >
            <Text style={[commonStyles.text, { color: colors.backgroundAlt, fontWeight: '600' }]}>
              Got it
            </Text>
          </TouchableOpacity>
        </View>
      </CenteredModalCard>
    </>
  );
}
