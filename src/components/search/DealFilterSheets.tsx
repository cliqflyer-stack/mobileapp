import React, { useState } from 'react';
import { Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Icon } from '../ui/Icon';
import { DealFilters, DealSort, DealStore, SORT_LABELS } from '../../data/dealData';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, radii, search, spacing, useTheme, iconSizes } from '../../theme';
import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';

interface ChoiceRowProps {
  label: string;
  detail?: string;
  selected: boolean;
  kind: 'radio' | 'checkbox';
  onPress: () => void;
}

/** One line to pick, in a sheet. */
export const ChoiceRow: React.FC<ChoiceRowProps> = ({ label, detail, selected, kind, onPress }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={styles.row}
      accessibilityRole={kind}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
    >
      <View style={[styles.mark, kind === 'radio' && styles.round, selected && styles.markOn]}>
        {selected ? <Icon name="check" size={iconSizes.compact} color={colors.textInverse} /> : null}
      </View>
      <View style={styles.text}>
        <Text style={[styles.label, fonts.semiBold]}>{label}</Text>
        {detail ? <Text style={[styles.detail, fonts.regular]}>{detail}</Text> : null}
      </View>
    </TouchableOpacity>
  );
};

interface SheetProps {
  visible: boolean;
  filters: DealFilters;
  onChange: (filters: DealFilters) => void;
  onClose: () => void;
}

export const SortSheet: React.FC<SheetProps> = ({ visible, filters, onChange, onClose }) => (
  <BottomSheet visible={visible} title="Sort by" onClose={onClose}>
    {(Object.keys(SORT_LABELS) as DealSort[]).map((sort) => (
      <ChoiceRow
        key={sort}
        kind="radio"
        label={SORT_LABELS[sort]}
        selected={!filters.firstMerchantIds && filters.sort === sort}
        onPress={() => {
          onChange({ ...filters, sort, firstMerchantIds: undefined });
          onClose();
        }}
      />
    ))}
  </BottomSheet>
);

/** Choices are applied together, so each tick does not reload the list behind the sheet. */
const FilterForm: React.FC<SheetProps & { stores: readonly DealStore[] }> = ({
  visible,
  filters,
  stores,
  onChange,
  onClose,
}) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  // Side by side, the button labels are cut off once the text is this large.
  const stacked = useWindowDimensions().fontScale > 1.4;
  const [onSale, setOnSale] = useState(filters.onSale);
  const [chosen, setChosen] = useState<readonly string[]>(filters.merchantIds);

  const toggle = (id: string) =>
    setChosen((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  const apply = (next: Pick<DealFilters, 'onSale' | 'merchantIds'>) => {
    onChange({ ...filters, ...next });
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      title="Filter"
      onClose={onClose}
      footer={
        <View style={[styles.footer, stacked && styles.footerStacked]}>
          <Button
            label="Clear"
            variant="secondary"
            style={stacked ? undefined : styles.clear}
            onPress={() => apply({ onSale: false, merchantIds: [] })}
          />
          <Button label="Show deals" style={stacked ? undefined : styles.apply} onPress={() => apply({ onSale, merchantIds: chosen })} />
        </View>
      }
    >
      <ChoiceRow
        kind="checkbox"
        label="On sale"
        detail="Below the regular price"
        selected={onSale}
        onPress={() => setOnSale((value) => !value)}
      />
      {stores.length > 0 && (
        <Text style={[styles.heading, fonts.bold]} accessibilityRole="header">
          Stores
        </Text>
      )}
      {stores.map((store) => (
        <ChoiceRow
          key={store.merchantId}
          kind="checkbox"
          label={store.name}
          detail={`${store.count} ${store.count === 1 ? 'deal' : 'deals'}`}
          selected={chosen.includes(store.merchantId)}
          onPress={() => toggle(store.merchantId)}
        />
      ))}
    </BottomSheet>
  );
};

/** Starts from the filters in use each time it opens. */
export const FilterSheet: React.FC<SheetProps & { stores: readonly DealStore[] }> = (props) =>
  props.visible ? <FilterForm {...props} /> : null;

const useStyles = createThemedStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  mark: {
    width: 22,
    height: 22,
    borderRadius: radii.sm,
    borderWidth: 1.5,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceWhite,
  },
  round: {
    borderRadius: radii.full,
  },
  markOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  // With large text the detail moves below the label instead of pushing it out.
  text: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.md,
  },
  label: {
    flexShrink: 1,
    fontSize: search.type.body,
    color: colors.primaryDark,
  },
  detail: {
    fontSize: search.type.small,
    color: colors.textMutedDark,
  },
  heading: {
    marginTop: spacing.md,
    fontSize: search.type.body,
    color: colors.primaryDark,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingTop: spacing.lg,
  },
  footerStacked: {
    flexDirection: 'column',
    gap: 0,
  },
  clear: {
    flex: 1,
  },
  apply: {
    flex: 2,
  },
}));
