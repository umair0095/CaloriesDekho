import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import Icon from '../../components/Icon';
import { useTheme } from '../../theme/useTheme';
import OnboardingCard from './OnboardingCard';

export interface IntroBenefitItem {
  icon: string;
  title: string;
  subtitle: string;
}

interface OnboardingScreenProps {
  title: string;
  subtitle: string;
  icon?: string;
  imageSource?: any;
  benefits?: IntroBenefitItem[];
}

export default function OnboardingScreen({ title, subtitle, icon, imageSource, benefits }: OnboardingScreenProps) {
  const { colors } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        wrap: {
          flex: 1,
          alignItems: 'center',
          paddingHorizontal: 24,
          paddingTop: 20,
        },
        hero: {
          marginTop: 8,
          marginBottom: 24,
        },
        heroIconWrap: {
          width: 100,
          height: 100,
          borderRadius: 50,
          backgroundColor: colors.primaryMuted,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 2,
          borderColor: colors.primary + '33',
        },
        logo: {
          width: 100,
          height: 100,
          borderRadius: 50,
        },
        title: {
          fontSize: 28,
          fontWeight: '800',
          color: colors.text,
          textAlign: 'center',
          marginBottom: 10,
          letterSpacing: -0.5,
          lineHeight: 34,
          textTransform: 'capitalize',
        },
        subtitle: {
          fontSize: 15,
          color: colors.textSecondary,
          textAlign: 'center',
          lineHeight: 23,
          maxWidth: 320,
        },
        benefitList: {
          marginTop: 24,
          width: '100%',
          gap: 10,
        },
      }),
    [colors],
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.hero}>
        {imageSource ? (
          <Image source={imageSource} style={styles.logo} resizeMode="contain" accessibilityLabel="CaloriesDekho logo" />
        ) : (
          <View style={styles.heroIconWrap}>
            <Icon name={(icon ?? 'sparkles-outline') as any} size={42} color={colors.primary} />
          </View>
        )}
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      {benefits ? (
        <View style={styles.benefitList}>
          {benefits.map((item, index) => (
            <OnboardingCard key={`${item.title}-${index}`} icon={item.icon} title={item.title} subtitle={item.subtitle} />
          ))}
        </View>
      ) : null}
    </View>
  );
}
