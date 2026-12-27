import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, iconSizes, radii, search, spacing, useTheme } from '../../theme';
import { Icon } from '../ui/Icon';

interface RecentSearchPillProps {
  term: string;
  /** Shows a cross: a tap then removes the search. */
  editing: boolean;
  onPress: () => void;
}

/** One earlier search on the search page. */
export const RecentSearchPill: React.FC<RecentSearchPillProps> = ({ term, editing, onPress }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={styles.pill}
      accessibilityRole="button"
      accessibilityLabel={editing ? `Remove ${term} from recent searches` : `Search for ${term} again`}
    >
      {editing ? null : <Icon name="search" size={iconSizes.small} color={colors.textMutedDark} />}
      <Text style={[styles.label, fonts.semiBold]} numberOfLines={1}>
        {term}
      </Text>
      {editing ? <Icon name="x" size={iconSizes.small} color={colors.primaryDark} /> : null}
    </TouchableOpacity>
  );
};

const useStyles = createThemedStyles((colors) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: search.touch,
    maxWidth: '100%',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.borderButton,
    backgroundColor: colors.surfaceWhite,
  },
  label: {
    flexShrink: 1,
    fontSize: search.type.body,
    color: colors.primaryDark,
  },
}));
