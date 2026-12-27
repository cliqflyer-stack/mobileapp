import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, search, spacing } from '../../theme';

interface SectionHeaderProps {
  title: string;
  action?: string;
  onAction?: () => void;
  actionLabel?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, action, onAction, actionLabel }) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  return (
    <View style={styles.row}>
      <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
        {title}
      </Text>
      {action ? (
        <TouchableOpacity
          onPress={onAction}
          activeOpacity={0.7}
          style={styles.action}
          accessibilityRole="button"
          accessibilityLabel={actionLabel ?? action}
        >
          <Text style={[styles.actionText, fonts.semiBold]}>{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: search.touch,
    marginTop: spacing.sm,
  },
  title: {
    flexShrink: 1,
    fontSize: search.type.section,
    color: colors.primaryDark,
  },
  action: {
    minHeight: search.touch,
    minWidth: search.touch,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: search.type.small,
    color: colors.primary,
  },
}));
