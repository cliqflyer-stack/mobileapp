import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Icon } from '../ui/Icon';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, settings, spacing, useTheme, iconSizes } from '../../theme';

interface FaqRowProps {
  question: string;
  answer: string;
  startOpen?: boolean;
}

/** A question that opens to show its answer. */
export const FaqRow: React.FC<FaqRowProps> = ({ question, answer, startOpen = false }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const [open, setOpen] = useState(startOpen);
  return (
    <View>
      <TouchableOpacity
        style={styles.row}
        onPress={() => setOpen((now) => !now)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={question}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
      >
        <Text style={[styles.question, fonts.semiBold]}>{question}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={iconSizes.control} color={colors.textMutedDark} />
      </TouchableOpacity>
      {open ? <Text style={[styles.answer, fonts.regular]}>{answer}</Text> : null}
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: settings.plainRowHeight,
    paddingVertical: spacing.sm,
  },
  question: { flex: 1, fontSize: settings.type.row, lineHeight: 19, color: colors.primaryDark },
  answer: { fontSize: settings.type.body, lineHeight: 20, color: colors.textSecondary, paddingBottom: spacing.md },
}));
