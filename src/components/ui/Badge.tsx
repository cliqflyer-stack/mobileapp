import React from 'react';
import { View, Text, ViewStyle, TextStyle } from 'react-native';
import { Icon, type IconName } from './Icon';
import { createThemedStyles, iconSizes, radii, useTheme } from '../../theme';

interface ChipProps {
  label: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Chip: React.FC<ChipProps> = ({ label, style, textStyle }) => {
  const styles = useStyles();
  return (
    <View style={[styles.chipContainer, style]}>
      <Text style={[styles.chipText, textStyle]}>{label}</Text>
    </View>
  );
};

interface IconBadgeProps {
  iconName: IconName;
  size?: number;
  iconSize?: number;
  backgroundColor?: string;
  iconColor?: string;
  shape?: 'circle' | 'squircle';
  style?: ViewStyle;
}

export const IconBadge: React.FC<IconBadgeProps> = ({
  iconName,
  size = 48,
  iconSize = iconSizes.standard,
  backgroundColor,
  iconColor,
  shape = 'circle',
  style,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fill = backgroundColor ?? colors.accentLime;
  const ink = iconColor ?? colors.textOnLime;
  const borderRadius = shape === 'circle' ? size / 2 : radii.lg;

  return (
    <View
      style={[
        styles.iconBadge,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor: fill,
        },
        style,
      ]}
    >
      <Icon name={iconName} size={iconSize} color={ink} />
    </View>
  );
};

interface HeroStickerProps {
  style?: ViewStyle;
}

export const HeroSticker: React.FC<HeroStickerProps> = ({ style }) => {
  const styles = useStyles();
  return (
    <View style={[styles.heroSticker, style]}>
      <Text style={styles.heroStickerMore}>more</Text>
      <Text style={styles.heroStickerLess}>for less.</Text>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  chipContainer: {
    backgroundColor: colors.accentLime,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.full,
    alignSelf: 'flex-start',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textOnLime,
  },
  iconBadge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSticker: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.accentLime,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  heroStickerMore: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.primaryDark,
    lineHeight: 36,
    letterSpacing: -0.5,
  },
  heroStickerLess: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.primaryDark,
    marginTop: 1,
  },
}));
