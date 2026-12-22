import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../ui/Icon';
import { useShoppingList } from '../../context/ShoppingListContext';
import { groupByStore, ListTarget, MAX_CUSTOM_NAME, suggestNames } from '../../data/listData';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, lists, radii, shadows, spacing, useTheme, iconSizes } from '../../theme';
import { KeyboardSafeView } from '../ui/KeyboardSafeView';

interface AddItemBarProps {
  /** The list the item goes to. */
  target: ListTarget;
  onTargetChange: (target: ListTarget) => void;
  onClose: () => void;
}

const SUGGESTIONS = 3;
/** How long the keyboard may take to come back before the store list goes without it. */
const KEYBOARD_WAIT_MS = 500;

/**
 * A text field above the keyboard for adding anything to the shopping list, with names typed before
 * as suggestions. It stays open to add several things in a row; a tap outside closes it.
 */
export const AddItemBar: React.FC<AddItemBarProps> = ({ target, onTargetChange, onClose }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const insets = useSafeAreaInsets();
  const { items, typed, addCustom } = useShoppingList();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [text, setText] = useState('');
  /** The store list takes the keyboard's place, at the keyboard's height. */
  const [picking, setPicking] = useState(false);
  const [keyboardShown, setKeyboardShown] = useState(false);
  const [panelHeight, setPanelHeight] = useState<number>(lists.addBar.panelHeight);
  const wait = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const targets = useMemo<ListTarget[]>(() => {
    // Without a merchant id a store cannot be added to; only the shopper's own list has none.
    const found = groupByStore(items).filter((group, index) => index === 0 || group.merchantId);
    return found.some((group) => group.merchantId === target.merchantId) ? found : [...found, target];
  }, [items, target]);
  const suggestions = suggestNames(typed, items, target, text, SUGGESTIONS);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (event) => {
      clearTimeout(wait.current);
      setKeyboardShown(true);
      setPicking(false);
      if (event.endCoordinates.height > lists.addBar.minPanelHeight) setPanelHeight(event.endCoordinates.height);
    });
    const gone = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardShown(false));
    return () => {
      clearTimeout(wait.current);
      shown.remove();
      gone.remove();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  const type = () => {
    input.current?.focus();
    clearTimeout(wait.current);
    // The store list stays until the keyboard covers it, so the field does not jump.
    wait.current = setTimeout(() => setPicking(false), Platform.OS === 'web' ? 0 : KEYBOARD_WAIT_MS);
  };

  const togglePicking = () => {
    if (picking) return type();
    clearTimeout(wait.current);
    setPicking(true);
    Keyboard.dismiss();
  };

  const add = (name: string) => {
    if (!addCustom(name, target)) return;
    setText('');
    AccessibilityInfo.announceForAccessibility(`${name.trim()} added to ${target.merchantName}`);
    if (!picking) input.current?.focus();
  };

  return (
    <View style={styles.overlay}>
      <KeyboardSafeView enabled={!picking}>
        <Pressable style={styles.outside} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close add item" />

        <View style={styles.bar}>
          <View style={styles.field}>
            <View style={styles.inputArea}>
              <Text style={[styles.label, fonts.semiBold]} onPress={type} accessible={false}>
                Add Item
              </Text>
              <TextInput
                ref={input}
                value={text}
                onChangeText={setText}
                // From the event: after fast typing the state can still be a few letters behind.
                onSubmitEditing={({ nativeEvent }) => (nativeEvent.text.trim() ? add(nativeEvent.text) : onClose())}
                autoFocus
                submitBehavior="submit"
                returnKeyType="done"
                maxLength={MAX_CUSTOM_NAME}
                autoCapitalize="sentences"
                style={[styles.input, fonts.regular]}
                selectionColor={colors.primary}
                accessibilityLabel={`Add item to ${target.merchantName}`}
              />
            </View>
            <TouchableOpacity
              onPress={togglePicking}
              activeOpacity={0.7}
              style={styles.target}
              accessibilityRole="button"
              accessibilityState={{ expanded: picking }}
              aria-expanded={picking}
              accessibilityLabel={`List: ${target.merchantName}`}
              accessibilityHint="Chooses the list this goes to"
            >
              <Text style={[styles.targetText, fonts.semiBold]} numberOfLines={1}>
                {target.merchantName}
              </Text>
              <Icon name={picking ? 'chevron-up' : 'chevron-down'} size={iconSizes.control} color={colors.primary} />
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.suggestions,
              !keyboardShown && !picking && { paddingBottom: Math.max(insets.bottom, spacing.sm) },
            ]}
          >
            {suggestions.map((name) => (
              <TouchableOpacity
                key={name}
                onPress={() => add(name)}
                activeOpacity={0.7}
                style={styles.suggestion}
                accessibilityRole="button"
                accessibilityLabel={`Add ${name}`}
              >
                <Text style={[styles.suggestionText, fonts.semiBold]} numberOfLines={1}>
                  {name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {picking ? (
            <ScrollView
              style={[styles.panel, { height: panelHeight }]}
              contentContainerStyle={{ paddingBottom: insets.bottom }}
              keyboardShouldPersistTaps="handled"
            >
              {targets.map((option) => {
                const selected = option.merchantId === target.merchantId;
                return (
                  <TouchableOpacity
                    key={option.merchantId ?? 'my-list'}
                    onPress={() => {
                      onTargetChange({ merchantId: option.merchantId, merchantName: option.merchantName });
                      type();
                    }}
                    activeOpacity={0.7}
                    style={styles.option}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    aria-checked={selected}
                    accessibilityLabel={option.merchantName}
                  >
                    <Text style={[styles.optionText, selected ? fonts.semiBold : fonts.regular]} numberOfLines={1}>
                      {option.merchantName}
                    </Text>
                    {selected ? <Icon name="check" color={colors.primary} /> : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
      </KeyboardSafeView>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  overlay: {
    ...StyleSheet.absoluteFill,
  },
  outside: {
    flex: 1,
  },
  bar: {
    backgroundColor: colors.background,
    ...shadows.dock,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: lists.addBar.height,
    margin: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.borderFocus,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceWhite,
  },
  inputArea: {
    flex: 1,
    paddingVertical: spacing.sm,
  },
  label: {
    fontSize: lists.type.small,
    color: colors.primary,
  },
  input: {
    minHeight: lists.addBar.inputHeight,
    padding: 0,
    fontSize: lists.type.input,
    color: colors.primaryDark,
    // The box around it shows the focus.
    ...Platform.select({ web: { outlineStyle: 'none' } as object }),
  },
  target: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    maxWidth: '50%',
    minHeight: lists.touch,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.sageContainer,
  },
  targetText: {
    flexShrink: 1,
    fontSize: lists.type.name,
    color: colors.primaryDark,
  },
  suggestions: {
    flexDirection: 'row',
    gap: 1,
    minHeight: lists.touch,
    backgroundColor: colors.iconContainerBg,
  },
  suggestion: {
    flex: 1,
    minHeight: lists.touch,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.sageContainer,
  },
  suggestionText: {
    fontSize: lists.type.name,
    color: colors.primaryDark,
  },
  panel: {
    flexGrow: 0,
    backgroundColor: colors.surfaceWhite,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: lists.addBar.optionHeight,
    paddingHorizontal: lists.gutter,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  optionText: {
    flexShrink: 1,
    fontSize: lists.type.input,
    color: colors.primaryDark,
  },
}));
