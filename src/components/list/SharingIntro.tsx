import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, iconSizes, lists, spacing, useTheme } from '../../theme';
import { Icon } from '../ui/Icon';
import { ShareListArt } from './ShareListArt';

interface SharingIntroProps {
  text: string;
  /** Small print under the picture: what happens to both lists. */
  note: string;
  onLearnMore: () => void;
}

/** What sharing a list means, the same on the sheet that sends an invitation and the one that accepts it. */
export const SharingIntro: React.FC<SharingIntroProps> = ({ text, note, onLearnMore }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  return (
    <View style={styles.intro}>
      <Text style={[styles.text, fonts.regular]}>{text}</Text>
      <ShareListArt />
      <TouchableOpacity onPress={onLearnMore} activeOpacity={0.7} style={styles.link} accessibilityRole="link">
        <Text style={[styles.linkText, fonts.semiBold]}>Learn more about how sharing works</Text>
        <Icon name="chevron-right" size={iconSizes.small} color={colors.primary} />
      </TouchableOpacity>
      <Text style={[styles.note, fonts.regular]}>{note}</Text>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  intro: {
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  text: {
    fontSize: lists.type.input,
    lineHeight: 22,
    textAlign: 'center',
    color: colors.primaryDark,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: lists.touch,
  },
  linkText: {
    flexShrink: 1,
    fontSize: lists.type.name,
    color: colors.primary,
  },
  note: {
    fontSize: lists.type.body,
    lineHeight: 19,
    textAlign: 'center',
    color: colors.textSecondary,
  },
}));
