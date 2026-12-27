import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { ApiError } from '../../services/http';
import { ListSharing, sharingApi } from '../../services/sharingApi';
import { createThemedStyles, lists, spacing, useTheme } from '../../theme';
import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { FormMessage } from '../ui/FormMessage';
import { SharingIntro } from './SharingIntro';

interface AcceptInviteSheetProps {
  /** From the link that was opened. */
  token: string;
  signedIn: boolean;
  /** The invitation stays open, so it is here again after signing in. */
  onSignIn: () => void;
  onAccepted: (sharing: ListSharing) => Promise<void>;
  /** Forgets the invitation on this phone. The link keeps working. */
  onClose: () => void;
  onLearnMore: () => void;
}

/** `final` for an answer that asking again cannot change. */
type Problem = { message: string; final: boolean };

const problemOf = (err: unknown): Problem =>
  err instanceof ApiError
    ? { message: err.message, final: err.status === 409 || err.status === 410 }
    : { message: 'Something went wrong. Please try again.', final: false };

/** Asks before combining lists: who invites, and what happens to the shopper's own list. */
export const AcceptInviteSheet: React.FC<AcceptInviteSheetProps> = ({
  token,
  signedIn,
  onSignIn,
  onAccepted,
  onClose,
  onLearnMore,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const [inviter, setInviter] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    sharingApi
      .previewInvite(token)
      .then(({ inviterName }) => active && setInviter(inviterName))
      .catch((err) => active && setProblem(problemOf(err)));
    return () => {
      active = false;
    };
  }, [token, signedIn, attempt]);

  const retry = () => {
    setProblem(null);
    setAttempt((n) => n + 1);
  };

  const accept = async () => {
    setAccepting(true);
    setProblem(null);
    try {
      const { sharing } = await sharingApi.acceptInvite(token);
      await onAccepted(sharing);
    } catch (err) {
      setProblem(problemOf(err));
      setAccepting(false);
    }
  };

  const loading = signedIn && inviter === null && problem === null;
  const action = !signedIn ? (
    <Button label="Sign in to accept" onPress={onSignIn} />
  ) : problem?.final ? null : inviter !== null ? (
    <Button label="Accept invite" iconName="user-round-plus" onPress={() => void accept()} loading={accepting} />
  ) : problem ? (
    <Button label="Try again" onPress={retry} />
  ) : null;

  return (
    <BottomSheet
      visible
      title="Combine your shopping lists"
      // Not while the lists are being combined: the answer decides what this phone shows.
      onClose={accepting ? () => undefined : onClose}
      footer={
        <View style={styles.actions}>
          {problem ? <FormMessage tone="error" message={problem.message} /> : null}
          {action}
          <Button label={problem?.final ? 'Close' : 'No thanks'} variant="text" onPress={onClose} disabled={accepting} />
        </View>
      }
    >
      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={styles.loading}
          accessibilityLabel="Loading the invitation"
        />
      ) : problem?.final ? null : (
        <>
          {inviter !== null ? (
            <View style={styles.from} accessible>
              <Text style={[styles.fromLabel, fonts.regular]}>Start sharing with</Text>
              <Text style={[styles.fromName, fonts.bold]} numberOfLines={2}>
                {inviter}
              </Text>
            </View>
          ) : null}
          <SharingIntro
            text="A friend invites you to plan and shop from one list together."
            note="Your list and theirs become one. Everyone on it sees and can change all items, including yours."
            onLearnMore={onLearnMore}
          />
        </>
      )}
    </BottomSheet>
  );
};

const useStyles = createThemedStyles((colors) => ({
  actions: {
    paddingTop: spacing.sm,
  },
  loading: {
    marginVertical: spacing['4xl'],
  },
  from: {
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  fromLabel: {
    fontSize: lists.type.body,
    color: colors.textSecondary,
  },
  fromName: {
    fontSize: lists.type.price,
    textAlign: 'center',
    color: colors.primaryDark,
  },
}));
