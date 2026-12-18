import React from 'react';
import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import Animated, { Easing, FadeIn } from 'react-native-reanimated';
import { colors, spacing, radii } from '../theme';
import { AppHeader, Button, Chip, ScreenWrapper } from '../components/ui';

interface WelcomeScreenProps {
  onCreateAccount: () => void;
  onSignIn: () => void;
  onContinueAsGuest: () => void;
}

const ENTER_MS = 450;
const STAGGER_MS = 80;

// A calm ease-out fade, staggered top to bottom. No spring and no movement, so nothing bounces.
const enter = (index: number) =>
  FadeIn.delay(index * STAGGER_MS)
    .duration(ENTER_MS)
    .easing(Easing.out(Easing.cubic));

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onCreateAccount,
  onSignIn,
  onContinueAsGuest,
}) => {
  return (
    <ScreenWrapper contentContainerStyle={styles.content}>
      <AppHeader rightAction="bell" onRightPress={() => {}} />

      <Animated.View entering={enter(0)} style={styles.hero}>
        <Image
          source={require('../../assets/images/welcome/swippe-hero.png')}
          style={styles.heroImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          accessibilityRole="image"
          accessibilityLabel="Swippe — your everyday advantage"
        />
      </Animated.View>

      <Animated.Text entering={enter(1)} style={styles.descriptionText}>
        Your neighbourhood deals, weekly flyers and a clever little shopping companion.
      </Animated.Text>

      <Animated.View entering={enter(2)} style={styles.chipsRow}>
        <Chip label="Find nearby" style={styles.chip} textStyle={styles.chipText} />
        <Chip label="Compare smarter" style={styles.chip} textStyle={styles.chipText} />
        <Chip label="Save your picks" style={styles.chip} textStyle={styles.chipText} />
      </Animated.View>

      <Animated.View entering={enter(3)} style={styles.actionSection}>
        <Button
          label="Create an account"
          showArrow
          arrowPosition="left"
          variant="primary"
          style={styles.primaryButton}
          onPress={onCreateAccount}
          accessibilityLabel="Create an account"
        />
        <Button
          label="Sign in"
          variant="secondary"
          style={styles.secondaryButton}
          onPress={onSignIn}
          accessibilityLabel="Sign in"
        />
        <Button
          label="Just browsing? Continue as guest"
          variant="text"
          style={styles.guestButton}
          textStyle={styles.guestButtonText}
          onPress={onContinueAsGuest}
          accessibilityLabel="Continue as guest"
        />
      </Animated.View>

      <Animated.Text entering={enter(4)} style={styles.footnote}>
        By continuing, you agree to our Terms & Privacy Policy. Concept experience • all displayed
        offers are illustrative.
      </Animated.Text>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing['2xl'],
    gap: 18,
  },
  hero: {
    height: 260,
    borderRadius: radii['3xl'],
    backgroundColor: colors.accentLime,
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  descriptionText: {
    fontSize: 16,
    lineHeight: 21.6,
    color: colors.primaryDark,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionSection: {
    gap: spacing.sm,
  },
  primaryButton: {
    height: 50,
    borderRadius: radii.full,
    marginVertical: 0,
  },
  secondaryButton: {
    height: 50,
    borderRadius: radii.full,
    borderColor: colors.borderButton,
    marginVertical: 0,
  },
  guestButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
  guestButtonText: {
    fontSize: 14,
    fontWeight: '400',
    color: colors.primary,
  },
  footnote: {
    fontSize: 10,
    lineHeight: 13.5,
    color: colors.textMutedDark,
  },
});
