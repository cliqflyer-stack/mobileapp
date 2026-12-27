import React from 'react';
import { TouchableOpacity, Text, View, ViewStyle, TextStyle, ActivityIndicator } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Icon, type IconName } from './Icon';
import { googleMark } from './googleMark';
import { createThemedStyles, iconSizes, radii, settings, spacing, useTheme } from '../../theme';

/** `selected` is for something that is switched on, like the lime tick of the shopping list. */
export type ButtonVariant = 'primary' | 'secondary' | 'social' | 'outline' | 'selected' | 'danger' | 'text';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  style?: ViewStyle;
  textStyle?: TextStyle;
  /** `card` is the squarer button of the settings screens; the default is a pill. */
  shape?: 'pill' | 'card';
  iconName?: IconName;
  /** A chevron before the label, on the button that moves a flow forward. */
  showArrow?: boolean;
  socialType?: 'facebook' | 'google' | 'apple' | 'email';
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  style,
  textStyle,
  shape = 'pill',
  iconName,
  showArrow = false,
  socialType,
  loading = false,
  disabled = false,
  accessibilityLabel,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const isDanger = variant === 'danger';
  const isSelected = variant === 'selected';
  const ink = variant === 'primary' || isDanger ? colors.textInverse : isSelected ? colors.textOnLime : colors.primary;
  const isSecondary = variant === 'secondary';
  const isSocial = variant === 'social';
  const isOutline = variant === 'outline';
  const isText = variant === 'text';

  const renderSocialIcon = () => {
    switch (socialType) {
      case 'facebook':
        return (
          <View style={styles.socialIconContainer}>
            <Ionicons name="logo-facebook" size={24} color={colors.socialFacebook} />
          </View>
        );
      case 'google':
        return (
          <View style={styles.socialIconContainer}>
            <SvgXml xml={googleMark} width={iconSizes.standard} height={iconSizes.standard} />
          </View>
        );
      case 'apple':
        return (
          <View style={styles.socialIconContainer}>
            <Ionicons name="logo-apple" size={22} color={colors.socialApple} />
          </View>
        );
      case 'email':
        return (
          <View style={styles.socialIconContainer}>
            <Icon name="mail" color={colors.primaryDark} />
          </View>
        );
      default:
        return null;
    }
  };

  if (isText) {
    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled || loading}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        style={[styles.textButton, style]}
      >
        <Text style={[styles.textButtonLabel, textStyle]}>{label}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: disabled || loading }}
      style={[
        styles.base,
        variant === 'primary' && styles.primary,
        isDanger && styles.danger,
        shape === 'card' && styles.card,
        isSecondary && styles.secondary,
        isSocial && styles.social,
        isOutline && styles.outline,
        isSelected && styles.selected,
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={ink} />
      ) : (
        <View style={styles.contentRow}>
          {isSocial && renderSocialIcon()}

          {(iconName || showArrow) && !isSocial ? (
            <Icon
              name={iconName ?? 'chevron-right'}
              color={ink}
              style={styles.leadingIcon}
            />
          ) : null}

          <Text style={[styles.label, { color: ink }, textStyle]}>
            {label}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const useStyles = createThemedStyles((colors) => ({
  base: {
    // Grows with large text, so a label is never cut off.
    minHeight: 50,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginVertical: 5,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    width: '100%',
  },
  primary: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  danger: {
    backgroundColor: colors.danger,
  },
  card: {
    minHeight: settings.buttonHeight,
    borderRadius: radii.md,
  },
  secondary: {
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  social: {
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    justifyContent: 'center',
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  // The outline keeps its width, so switching between the two moves nothing.
  selected: {
    backgroundColor: colors.accentLime,
    borderWidth: 1.5,
    borderColor: colors.accentLime,
  },
  textButton: {
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textButtonLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  socialIconContainer: {
    position: 'absolute',
    left: 18,
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leadingIcon: {
    marginRight: spacing.sm,
  },
  label: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
}));
