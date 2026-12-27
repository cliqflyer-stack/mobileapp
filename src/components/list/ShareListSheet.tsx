import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { confirmAction } from '../../services/feedback';
import { ApiError } from '../../services/http';
import { shareListInvite } from '../../services/shareDeal';
import { ListPerson, ListSharing, sharingApi } from '../../services/sharingApi';
import { createThemedStyles, iconSizes, lists, radii, spacing, useTheme } from '../../theme';
import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { FormMessage } from '../ui/FormMessage';
import { Icon } from '../ui/Icon';
import { SharingIntro } from './SharingIntro';

interface ShareListSheetProps {
  visible: boolean;
  sharing: ListSharing | null;
  onClose: () => void;
  onLearnMore: () => void;
  /** Somebody left the list, so the people and the items have to be read again. */
  onChanged: () => Promise<void>;
}

const messageOf = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';

/** Sends an invitation to the shopping list and, once it is shared, shows who is on it. */
export const ShareListSheet: React.FC<ShareListSheetProps> = ({ visible, sharing, onClose, onLearnMore, onChanged }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const [busy, setBusy] = useState<'invite' | 'leave' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const people = sharing?.people ?? [];
  const isShared = people.length > 1;
  const isFull = sharing !== null && people.length >= sharing.maxPeople;

  const close = () => {
    setError(null);
    onClose();
  };

  const run = async (kind: 'invite' | 'leave' | 'remove', work: () => Promise<void>) => {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(null);
  };

  const invite = () =>
    run('invite', async () => {
      const { token } = await sharingApi.createInvite();
      // Opened over this sheet: iOS drops a share menu that opens while a sheet is closing.
      await shareListInvite(token);
      close();
    });

  const leave = () =>
    run('leave', async () => {
      const sure = await confirmAction(
        'Leave the shared list?',
        'You keep a copy of every item. Changes are no longer shared between you.',
        'Leave',
      );
      if (!sure) return;
      await sharingApi.leave();
      await onChanged();
      close();
    });

  const removePerson = (person: ListPerson) =>
    run('remove', async () => {
      const sure = await confirmAction(
        `Remove ${person.name}?`,
        'They keep a copy of the list, but no longer see or make changes to yours.',
        'Remove',
      );
      if (!sure) return;
      await sharingApi.removePerson(person.id);
      await onChanged();
    });

  return (
    <BottomSheet
      visible={visible}
      title={isShared ? 'Shared shopping list' : 'Share your shopping list'}
      onClose={close}
      footer={
        <View style={styles.actions}>
          {error ? <FormMessage tone="error" message={error} /> : null}
          {isFull ? null : (
            <Button
              label={isShared ? 'Invite someone else' : 'Send invitation link'}
              iconName="user-round-plus"
              onPress={() => void invite()}
              loading={busy === 'invite'}
              disabled={busy !== null && busy !== 'invite'}
            />
          )}
          {isShared ? (
            <Button
              label="Leave shared list"
              variant="secondary"
              onPress={() => void leave()}
              loading={busy === 'leave'}
              disabled={busy !== null && busy !== 'leave'}
            />
          ) : (
            <Button label="No thanks" variant="text" onPress={close} />
          )}
        </View>
      }
    >
      {isShared ? (
        <View style={styles.people}>
          {people.map((person) => (
            <View key={person.id} style={styles.person}>
              <View style={styles.avatar}>
                <Text style={[styles.initial, fonts.bold]} allowFontScaling={false}>
                  {person.name.trim().charAt(0).toUpperCase()}
                </Text>
              </View>
              <Text style={[styles.name, fonts.semiBold]} numberOfLines={2}>
                {person.isYou ? `${person.name} (you)` : person.name}
              </Text>
              {sharing?.isOwner && !person.isYou ? (
                <TouchableOpacity
                  onPress={() => void removePerson(person)}
                  disabled={busy !== null}
                  activeOpacity={0.7}
                  style={styles.remove}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${person.name} from the list`}
                >
                  <Icon name="x" size={iconSizes.control} color={colors.textMutedDark} />
                </TouchableOpacity>
              ) : null}
            </View>
          ))}
          <Text style={[styles.note, fonts.regular]}>
            {isFull
              ? `Everyone here sees and changes the same list. It is full with ${sharing?.maxPeople} people.`
              : 'Everyone here sees and changes the same list.'}
          </Text>
        </View>
      ) : (
        <SharingIntro
          text="Plan and shop from one list together. Changes show up for everyone in a few seconds."
          note="When they accept, your two lists become one. The link works for one person and ends after 7 days."
          onLearnMore={onLearnMore}
        />
      )}
    </BottomSheet>
  );
};

const useStyles = createThemedStyles((colors) => ({
  actions: {
    paddingTop: spacing.sm,
  },
  people: {
    paddingBottom: spacing.sm,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: lists.personHeight,
  },
  avatar: {
    width: lists.avatar,
    height: lists.avatar,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.accentLime,
  },
  initial: {
    fontSize: lists.type.input,
    color: colors.textOnLime,
  },
  name: {
    flex: 1,
    fontSize: lists.type.name,
    color: colors.primaryDark,
  },
  remove: {
    width: lists.touch,
    height: lists.touch,
    marginRight: -spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    marginTop: spacing.sm,
    fontSize: lists.type.body,
    lineHeight: 19,
    color: colors.textSecondary,
  },
}));
