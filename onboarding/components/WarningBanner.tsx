import React from 'react';
import { View, Text } from 'react-native';
import { colors, commonStyles } from '../../styles/commonStyles';
import Icon from '../../components/Icon';

interface WarningBannerProps {
  level: 'info' | 'warning' | 'danger';
  message: string;
}

export default function WarningBanner({ level, message }: WarningBannerProps) {
  const config = {
    info: {
      backgroundColor: colors.info + '20',
      borderColor: colors.info,
      iconName: 'information-circle-outline' as const,
      iconColor: colors.info,
    },
    warning: {
      backgroundColor: colors.warning + '20',
      borderColor: colors.warning,
      iconName: 'warning-outline' as const,
      iconColor: colors.warning,
    },
    danger: {
      backgroundColor: colors.error + '20',
      borderColor: colors.error,
      iconName: 'alert-circle-outline' as const,
      iconColor: colors.error,
    },
  };

  const { backgroundColor, borderColor, iconName, iconColor } = config[level];

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor,
        borderWidth: 1,
        borderColor,
        borderRadius: 18,
        padding: 16,
        marginVertical: 10,
        alignItems: 'flex-start',
      }}
    >
      <Icon name={iconName} size={24} color={iconColor} style={{ marginRight: 12, marginTop: 2 }} />
      <Text
        style={[
          commonStyles.text,
          {
            flex: 1,
            color: colors.text,
            lineHeight: 22,
          },
        ]}
      >
        {message}
      </Text>
    </View>
  );
}
