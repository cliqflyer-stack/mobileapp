import React, { useEffect } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, iconSizes, radii, settings, shadows, spacing } from '../../theme';
import { Icon, type IconName } from './Icon';

export interface HeaderMenuItem {
  icon: IconName;
  label: string;
  onPress: () => void;
}

interface HeaderMenuProps {
  items: readonly HeaderMenuItem[];
  /** From the top of the screen to the menu: the bottom of the button that opens it. */
  top: number;
  onClose: () => void;
}

/**
 * The choices behind a menu button in the top right corner. Render it last in the screen, while open.
 * It is part of the screen rather than a Modal: iOS drops a share sheet opened while a Modal closes.
 */
export const HeaderMenu: React.FC<HeaderMenuProps> = ({ items, top, onClose }) => {
  const styles = useStyles();
  const fonts = useInterFonts();

  // Android's Back closes the menu first. The newest listener is asked before the app's own.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  return (
    <View style={styles.overlay} accessibilityViewIsModal onAccessibilityEscape={onClose}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close menu"
      />
      <View style={[styles.card, { top }]} accessibilityRole="menu">
        {items.map(({ icon, label, onPress }) => (
          <TouchableOpacity
            key={label}
            style={styles.item}
            onPress={() => {
              onClose();
              onPress();
            }}
            activeOpacity={0.7}
            accessibilityRole="menuitem"
            accessibilityLabel={label}
          >
            <Icon name={icon} size={iconSizes.control} />
            <Text style={[styles.label, fonts.semiBold]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 1 },
  card: {
    position: 'absolute',
    right: spacing.lg,
    maxWidth: '80%',
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radii['2xl'],
    backgroundColor: colors.surfaceWhite,
    ...shadows.dock,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: settings.touch,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.backgroundSubtle,
  },
  label: { flexShrink: 1, fontSize: settings.type.row, color: colors.primaryDark },
}));
