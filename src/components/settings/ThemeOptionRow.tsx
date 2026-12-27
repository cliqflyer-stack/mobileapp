import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Icon, type IconName } from '../ui/Icon';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, radii, settings, spacing, useTheme, iconSizes } from '../../theme';

interface ThemeOptionRowProps {
  title: string;
  subtitle: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
}

/** One choice on the Appearance screen: icon tile, words, and a radio on the right. */
export const ThemeOptionRow: React.FC<ThemeOptionRowProps> = ({ title, subtitle, icon, selected, onPress }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="radio"
      accessibilityLabel={`${title}, ${subtitle}`}
      accessibilityState={{ checked: selected, selected }}
    >
      <View style={styles.tile}>
        <Icon name={icon} size={iconSizes.action} color={colors.primaryDark} />
      </View>
      <View style={styles.text}>
        <Text style={[styles.title, fonts.semiBold]}>{title}</Text>
        <Text style={[styles.subtitle, fonts.regular]}>{subtitle}</Text>
      </View>
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
    </TouchableOpacity>
  );
};

const useStyles = createThemedStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: settings.optionRowHeight,
    paddingVertical: spacing.md,
  },
  tile: {
    width: settings.optionTile,
    height: settings.optionTile,
    borderRadius: radii.lg,
    backgroundColor: colors.sageContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xs },
  title: { fontSize: settings.type.name, color: colors.primaryDark },
  subtitle: { fontSize: settings.type.row, lineHeight: 19, color: colors.textMutedDark },
  radio: {
    width: settings.radio,
    height: settings.radio,
    borderRadius: settings.radio / 2,
    borderWidth: settings.radioBorder,
    borderColor: colors.radioIdle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  radioDot: {
    width: settings.radioDot,
    height: settings.radioDot,
    borderRadius: settings.radioDot / 2,
    backgroundColor: colors.surfaceWhite,
  },
}));
