import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { useInterFonts } from '../../hooks/useInterFonts';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { KeyboardSafeView } from './KeyboardSafeView';
import { createThemedStyles, radii, spacing, useTheme } from '../../theme';

interface BottomSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Stays in place under the scrolling content. */
  footer?: React.ReactNode;
}

const Sheet: React.FC<Omit<BottomSheetProps, 'visible'>> = ({ title, onClose, children, footer }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const insets = useSafeAreaInsets();
  return (
    // The keyboard moves the sheet up instead of covering its fields.
    <KeyboardSafeView style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
      <View
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}
        accessibilityViewIsModal
      >
        <View style={styles.header}>
          <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
            {title}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.7}
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel={`Close ${title.toLowerCase()}`}
          >
            <Icon name="x" color={colors.primaryDark} />
          </TouchableOpacity>
        </View>
        <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer}
      </View>
    </KeyboardSafeView>
  );
};

/** A short list of choices that slides up over the screen. Mounts its content each time it opens. */
export const BottomSheet: React.FC<BottomSheetProps> = ({ visible, onClose, ...rest }) => {
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <SafeAreaProvider>
        <Sheet onClose={onClose} {...rest} />
      </SafeAreaProvider>
    </Modal>
  );
};

const useStyles = createThemedStyles((colors) => ({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: colors.scrim,
  },
  sheet: {
    width: '100%',
    // As wide as the app itself on the web.
    maxWidth: Platform.OS === 'web' ? 440 : undefined,
    maxHeight: '80%',
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.md,
    borderTopLeftRadius: radii['2xl'],
    borderTopRightRadius: radii['2xl'],
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  title: {
    flexShrink: 1,
    fontSize: 18,
    color: colors.primaryDark,
  },
  close: {
    width: 44,
    height: 44,
    marginRight: -spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
  },
}));
