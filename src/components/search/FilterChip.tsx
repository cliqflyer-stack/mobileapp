import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, radii, search } from '../../theme';

interface FilterChipProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  /** Drawn before the label. */
  icon?: React.ReactNode;
  accessibilityLabel?: string;
}

/** The small lime pills of the search page, dark green when selected. */
export const FilterChip: React.FC<FilterChipProps> = ({ label, selected, onPress, icon, accessibilityLabel }) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      hitSlop={SLOP}
      style={[styles.chip, selected && styles.selected]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={selected === undefined ? undefined : { selected }}
    >
      {icon}
      <Text style={[styles.label, fonts.semiBold, selected && styles.labelSelected]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const SLOP = { top: 9, bottom: 9, left: 4, right: 4 };

const useStyles = createThemedStyles((colors) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: search.chipHeight,
    maxWidth: 220,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
    backgroundColor: colors.accentLime,
  },
  selected: {
    backgroundColor: colors.primary,
  },
  label: {
    flexShrink: 1,
    fontSize: search.type.tiny,
    color: colors.textOnLime,
  },
  labelSelected: {
    color: colors.textInverse,
  },
}));
