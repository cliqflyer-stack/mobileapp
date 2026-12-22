import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { createThemedStyles, aiHome, fontFamilies, radii, spacing } from '../../theme';
import { AiEmptyArt } from './AiEmptyArt';

const { results, touchTarget } = aiHome;

interface AiEmptyStateProps {
  title: string;
  message: string;
  /** Tips shown as a short list under the message. */
  tips?: string[];
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** Ready-made searches to try instead. */
  suggestions?: string[];
  onSuggestion?: (query: string) => void;
}

/** Nothing to show: no product found, no product named, or the search failed. */
export const AiEmptyState: React.FC<AiEmptyStateProps> = ({
  title,
  message,
  tips,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  suggestions,
  onSuggestion,
}) => {
                                                           const styles = useStyles();
                                                           return (
  <View style={styles.card} accessibilityRole="summary">
    <AiEmptyArt />
    <Text style={styles.title} accessibilityRole="header">
      {title}
    </Text>
    <Text style={styles.message}>{message}</Text>

    {tips && tips.length > 0 && (
      <View style={styles.tips}>
        {tips.map((tip) => (
          <View key={tip} style={styles.tipRow}>
            <View style={styles.bullet} />
            <Text style={styles.tipText}>{tip}</Text>
          </View>
        ))}
      </View>
    )}

    <TouchableOpacity
      style={styles.primary}
      activeOpacity={0.85}
      onPress={onPrimary}
      accessibilityRole="button"
      accessibilityLabel={primaryLabel}
    >
      <Text style={styles.primaryText}>{primaryLabel}</Text>
    </TouchableOpacity>

    {secondaryLabel && onSecondary && (
      <TouchableOpacity
        style={styles.secondary}
        activeOpacity={0.7}
        onPress={onSecondary}
        accessibilityRole="button"
        accessibilityLabel={secondaryLabel}
      >
        <Text style={styles.secondaryText}>{secondaryLabel}</Text>
      </TouchableOpacity>
    )}

    {suggestions && suggestions.length > 0 && onSuggestion && (
      <View style={styles.suggestions}>
        <Text style={styles.suggestionsLabel}>Or try</Text>
        <View style={styles.chips}>
          {suggestions.map((query) => (
            <TouchableOpacity
              key={query}
              style={styles.chipTarget}
              activeOpacity={0.7}
              onPress={() => onSuggestion(query)}
              accessibilityRole="button"
              accessibilityLabel={`Search ${query}`}
            >
              <View style={styles.chip}>
                <Text style={styles.chipText}>{query}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    )}
  </View>
);
                                                         };

const useStyles = createThemedStyles((colors) => ({
  card: {
    alignItems: 'center',
    backgroundColor: colors.surfaceWhite,
    borderRadius: results.cardRadius,
    padding: results.cardPadding,
    paddingTop: spacing.xl,
  },
  title: {
    marginTop: spacing.sm,
    fontSize: results.type.heading,
    fontFamily: fontFamilies.interBold,
    color: colors.aiInk,
    textAlign: 'center',
  },
  message: {
    marginTop: spacing.sm,
    fontSize: results.type.body,
    lineHeight: results.type.bodyLine,
    color: colors.aiTextMuted,
    textAlign: 'center',
  },
  tips: {
    alignSelf: 'stretch',
    marginTop: spacing.lg,
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: colors.aiSheet,
  },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  bullet: {
    width: spacing.sm,
    height: spacing.sm,
    marginTop: spacing.sm - 1,
    borderRadius: radii.full,
    backgroundColor: colors.aiChip,
  },
  tipText: {
    flex: 1,
    fontSize: results.type.small,
    lineHeight: results.type.smallLine,
    color: colors.aiInk,
  },
  primary: {
    alignSelf: 'stretch',
    minHeight: results.buttonHeight,
    marginTop: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.aiButton,
  },
  primaryText: { fontSize: results.type.body, fontFamily: fontFamilies.interBold, color: colors.surfaceWhite },
  secondary: {
    alignSelf: 'stretch',
    minHeight: touchTarget,
    marginTop: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { fontSize: results.type.body, fontFamily: fontFamilies.interSemiBold, color: colors.aiInk },
  suggestions: { alignSelf: 'stretch', marginTop: spacing.sm },
  suggestionsLabel: {
    fontSize: results.type.eyebrow,
    fontFamily: fontFamilies.interSemiBold,
    color: colors.aiTextMuted,
    textAlign: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.sm },
  chipTarget: { minHeight: touchTarget, justifyContent: 'center' },
  chip: {
    minHeight: results.pillHeight,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.aiChip,
  },
  chipText: { fontSize: results.type.small, fontFamily: fontFamilies.interSemiBold, color: colors.aiInk },
}));
