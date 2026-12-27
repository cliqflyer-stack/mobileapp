import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, lists, radii, spacing } from '../../theme';

export type ListTab = 'shopping' | 'watch';

const TABS: { key: ListTab; label: string }[] = [
  { key: 'shopping', label: 'Shopping list' },
  { key: 'watch', label: 'Watch list' },
];

interface ListTabsProps {
  active: ListTab;
  onChange: (tab: ListTab) => void;
}

/** The two pills at the top. The dark one is the list on screen. */
export const ListTabs: React.FC<ListTabsProps> = ({ active, onChange }) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {TABS.map(({ key, label }) => {
        const selected = key === active;
        return (
          <TouchableOpacity
            key={key}
            onPress={() => onChange(key)}
            activeOpacity={0.8}
            hitSlop={SLOP}
            style={[styles.chip, selected && styles.chipSelected]}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            aria-selected={selected}
            accessibilityLabel={label}
          >
            <Text style={[styles.label, fonts.semiBold, selected && styles.labelSelected]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

/** Grows the pills to a 44pt touch target. */
const SLOP = { top: (lists.touch - lists.chipHeight) / 2, bottom: (lists.touch - lists.chipHeight) / 2 };

const useStyles = createThemedStyles((colors) => ({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    minHeight: lists.chipHeight,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.accentLime,
  },
  chipSelected: {
    backgroundColor: colors.primary,
  },
  label: {
    fontSize: lists.type.small,
    color: colors.textOnLime,
  },
  labelSelected: {
    color: colors.textInverse,
  },
}));
