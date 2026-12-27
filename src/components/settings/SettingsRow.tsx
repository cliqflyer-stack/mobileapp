import React from 'react';
import { ActivityIndicator, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Icon, type IconName } from '../ui/Icon';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, radii, settings, spacing, useTheme, iconSizes } from '../../theme';

interface SettingsRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  /** Words at the end of the row, in place of the arrow. */
  value?: string;
  /** Makes the row a switch, on or off. */
  on?: boolean;
  /** `title` only reddens the words; `all` also the icon. */
  danger?: 'title' | 'all';
  busy?: boolean;
  /** Without it the row only shows something. */
  onPress?: () => void;
  /** `link` for a row that leaves the app. */
  role?: 'button' | 'link';
}

export const SettingsRow: React.FC<SettingsRowProps> = ({
  title,
  subtitle,
  icon,
  value,
  on,
  danger,
  busy = false,
  onPress,
  role = 'button',
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const red = danger === 'all';
  const content = (
    <>
      {icon ? (
        <View style={[styles.icon, red && styles.iconRed]}>
          <Icon name={icon} color={red ? colors.danger : colors.primaryDark} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Text style={[styles.title, fonts.semiBold, danger && styles.titleRed]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, fonts.regular]}>{subtitle}</Text> : null}
      </View>
      {busy ? (
        <ActivityIndicator color={colors.primary} />
      ) : on !== undefined ? (
        // Only shows the state: the whole row is the switch.
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Switch
            value={on}
            trackColor={{ false: colors.borderButton, true: colors.primary }}
            thumbColor={on ? colors.accentLime : colors.surfaceWhite}
            ios_backgroundColor={colors.borderButton}
          />
        </View>
      ) : value ? (
        <Text style={onPress ? [styles.action, fonts.semiBold] : [styles.value, fonts.regular]}>{value}</Text>
      ) : onPress ? (
        <Icon name="chevron-right" size={iconSizes.small} color={colors.textMutedDark} />
      ) : null}
    </>
  );

  const height = icon ? styles.tall : styles.plain;
  if (!onPress) {
    return (
      <View style={[styles.row, height]} accessible>
        {content}
      </View>
    );
  }
  return (
    <TouchableOpacity
      style={[styles.row, height]}
      onPress={onPress}
      disabled={busy}
      activeOpacity={0.7}
      accessibilityRole={on === undefined ? role : 'switch'}
      accessibilityLabel={[title, subtitle, value].filter(Boolean).join(', ')}
      accessibilityState={{ busy, disabled: busy, checked: on }}
    >
      {content}
    </TouchableOpacity>
  );
};

const useStyles = createThemedStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  tall: { minHeight: settings.rowHeight },
  plain: { minHeight: settings.plainRowHeight },
  icon: {
    width: settings.iconTile,
    height: settings.iconTile,
    borderRadius: radii.md,
    backgroundColor: colors.sageContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconRed: { backgroundColor: colors.dangerTint },
  text: { flex: 1, gap: 2 },
  title: { fontSize: settings.type.row, color: colors.primaryDark },
  titleRed: { color: colors.danger },
  subtitle: { fontSize: settings.type.small, lineHeight: 16, color: colors.textMutedDark },
  action: { fontSize: settings.type.body, color: colors.primary },
  value: { fontSize: settings.type.body, color: colors.textMutedDark },
}));
