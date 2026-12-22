import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, settings, spacing, useTheme } from '../../theme';
import { BrandLogo } from './BrandLogo';
import { Icon, type IconName } from './Icon';

interface HeaderButtonProps {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  /** The side of the screen it sits on. Lines the icon, not its touch area, up with the content. */
  edge?: 'left' | 'right';
}

/** An icon in a header, in a 44pt touch area. */
export const HeaderButton: React.FC<HeaderButtonProps> = ({ icon, onPress, accessibilityLabel, edge }) => {
  const styles = useStyles();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[styles.button, edge === 'left' && styles.edgeLeft, edge === 'right' && styles.edgeRight]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Icon name={icon} />
    </TouchableOpacity>
  );
};

interface BackLinkProps {
  onPress: () => void;
  /** Where it leads. Plain "Back" when that varies. */
  label: string;
}

/** A back chevron followed by the name of the screen it leads to. */
export const BackLink: React.FC<BackLinkProps> = ({ onPress, label }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  return (
    <TouchableOpacity
      style={styles.backLink}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label === 'Back' ? 'Back' : `Back to ${label}`}
    >
      <Icon name="chevron-left" color={colors.primary} />
      <Text style={[styles.backText, fonts.semiBold]}>{label}</Text>
    </TouchableOpacity>
  );
};

interface AppHeaderProps {
  /** Small capitals beside the logo. */
  caption?: string;
  /** Shows the bell. */
  onBellPress?: () => void;
  /** Shows a back link under the logo. */
  onBack?: () => void;
  backLabel?: string;
}

/** The logo row at the top of Welcome, the sign-in screens and Account. */
export const AppHeader: React.FC<AppHeaderProps> = ({
  caption = 'Your everyday advantage',
  onBellPress,
  onBack,
  backLabel = 'Back',
}) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <BrandLogo height={32} />
        <Text style={[styles.caption, fonts.semiBold]}>{caption.toUpperCase()}</Text>
        {onBellPress ? (
          <HeaderButton icon="bell" onPress={onBellPress} accessibilityLabel="Price drops" edge="right" />
        ) : null}
      </View>
      {onBack ? <BackLink onPress={onBack} label={backLabel} /> : null}
    </View>
  );
};

interface TitleHeaderProps {
  onBack: () => void;
  /** Read out for the back button. */
  backAccessibilityLabel?: string;
  /** Small capitals in the middle, or something else to show there. */
  title: string | React.ReactElement;
  /** Usually a HeaderButton with edge="right". */
  right?: React.ReactNode;
  /** For a header that stays put above the page: brings its own side margins. */
  pinned?: boolean;
}

/** Back, a centred caption and at most one action. */
export const TitleHeader: React.FC<TitleHeaderProps> = ({ onBack, backAccessibilityLabel = 'Back', title, right, pinned = false }) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  return (
    <View style={[styles.titleRow, pinned && styles.pinned]}>
      <HeaderButton icon="chevron-left" onPress={onBack} accessibilityLabel={backAccessibilityLabel} edge="left" />
      <View style={styles.titleMiddle}>
        {typeof title === 'string' ? (
          <Text style={[styles.caption, fonts.semiBold]} numberOfLines={1}>
            {title.toUpperCase()}
          </Text>
        ) : (
          title
        )}
      </View>
      {right ?? <View style={[styles.button, styles.edgeRight]} />}
    </View>
  );
};

/** From the edge of a touch area to the icon in it. */
const ICON_INSET = 12;

const useStyles = createThemedStyles((colors) => ({
  container: {
    paddingBottom: spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 48,
  },
  caption: {
    flexShrink: 1,
    fontSize: settings.type.tag,
    textAlign: 'center',
    color: colors.textMutedDark,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: settings.touch,
  },
  pinned: { paddingHorizontal: settings.gutter },
  titleMiddle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    minWidth: settings.touch,
    height: settings.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  edgeLeft: { marginLeft: -ICON_INSET },
  edgeRight: { marginRight: -ICON_INSET },
  backLink: {
    flexShrink: 1,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: settings.touch,
    // Puts the chevron itself, not the empty space in its box, on the margin.
    marginLeft: -spacing.xs,
  },
  backText: {
    flexShrink: 1,
    fontSize: settings.type.row,
    color: colors.primary,
  },
}));
