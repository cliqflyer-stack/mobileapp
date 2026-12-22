import React from 'react';
import { Text, View } from 'react-native';
import { Icon } from '../ui/Icon';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, lists, spacing, useTheme, iconSizes } from '../../theme';

/** The small print under a list. */
export const ListNotice: React.FC<{ children: string; icon?: 'info' | 'wifi-off' }> = ({ children, icon = 'info' }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  return (
    <View style={styles.row}>
      <Icon name={icon} size={iconSizes.inline} color={colors.textMutedDark} style={styles.icon} />
      <Text style={[styles.text, fonts.regular]}>{children}</Text>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  icon: {
    marginTop: 1,
  },
  text: {
    flex: 1,
    fontSize: lists.type.tiny,
    lineHeight: 16,
    color: colors.textMutedDark,
  },
}));
