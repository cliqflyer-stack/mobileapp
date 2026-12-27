import React, { useRef, useState } from 'react';
import {
  LayoutRectangle,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ThemedStatusBar } from '../ui/ThemedStatusBar';
import Animated, { interpolate, SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedSvgXml } from '../ui/ThemedSvgXml';
import { useFonts } from 'expo-font';
// Per-weight imports keep the other Inter faces out of the app bundle.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { createThemedStyles, aiHome, fontFamilies, radii, useTheme } from '../../theme';
import { AiHomeBackground } from './AiHomeBackground';
import { mic } from './aiHomeSvgs';
import { AiSendButton } from './AiSendButton';
import { KeyboardSafeView } from '../ui/KeyboardSafeView';

const SUGGESTION_ROWS = [
  [
    { label: 'Pepsi & Coke deals', width: 160 },
    { label: 'Offers & coupons', width: 151 },
    { label: 'Milk & bread', width: 118 },
  ],
  [
    { label: 'Best deals near me', width: 167 },
    { label: 'Weekly essentials', width: 166 },
  ],
] as const;

interface AiHomeComposerProps {
  query: string;
  onChangeQuery: (query: string) => void;
  /** Called with a non-empty, trimmed query. */
  onSubmit: (query: string) => void;
  /** Starts dictating into the search box, or stops. */
  onVoiceSearch: () => void;
  isListening: boolean;
  /**
   * The wordmark is drawn by the parent so it can move it to the results header. This reports the
   * free area above the composer, in screen coordinates, that the wordmark is centred in.
   */
  onWordmarkAreaLayout: (layout: LayoutRectangle) => void;
  /**
   * A sheet the parent draws over the bottom of this view. `sheetOpen` 1 covers the chips; 0 leaves
   * `sheetPeek` points of it below them. No sheet: `sheetPeek` 0.
   */
  sheetOpen: SharedValue<number>;
  sheetPeek: number;
  /** True while that sheet covers the chips. */
  suggestionsCovered: boolean;
  onInputFocus: () => void;
}

// AI Home (Figma 509:10)
export const AiHomeComposer: React.FC<AiHomeComposerProps> = ({
  query,
  onChangeQuery,
  onSubmit,
  onVoiceSearch,
  isListening,
  onWordmarkAreaLayout,
  sheetOpen,
  sheetPeek,
  suggestionsCovered,
  onInputFocus,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [isInputFocused, setIsInputFocused] = useState(false);
  // The system font shows until Inter is ready, or if it fails to load.
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium });
  const regularFont = fontsLoaded ? styles.interRegular : null;
  const mediumFont = fontsLoaded ? styles.interMedium : styles.systemMedium;

  const submitTypedQuery = () => {
    const trimmed = query.trim();
    if (trimmed) {
      onSubmit(trimmed);
    } else {
      inputRef.current?.focus();
    }
  };

  const restingPadding = Math.max(insets.bottom, aiHome.homeIndicatorHeight) + aiHome.bottomGap;
  const bottomStyle = useAnimatedStyle(() => {
    if (sheetPeek === 0) return { paddingBottom: restingPadding };
    const lowered = Math.max(restingPadding, sheetPeek + aiHome.dockedResults.gap);
    return { paddingBottom: interpolate(sheetOpen.value, [0, 1], [lowered, restingPadding]) };
  });
  // Gone once covered: the sheet's rounded corners would show a bit of them.
  const chipsStyle = useAnimatedStyle(() => ({
    opacity: sheetPeek === 0 ? 1 : interpolate(sheetOpen.value, [0.8, 1], [1, 0], 'clamp'),
  }));

  return (
    <View style={styles.screen}>
      <ThemedStatusBar />
      <AiHomeBackground />

      <KeyboardSafeView>
        {/* Scrolls only when a short screen cannot fit everything above the keyboard. */}
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
          onLayout={() => {
            // The search box is at the bottom: keep it in view when the keyboard takes its room.
            if (inputRef.current?.isFocused()) scrollRef.current?.scrollToEnd({ animated: false });
          }}
        >
          <View
            style={styles.wordmarkArea}
            onLayout={(event) => onWordmarkAreaLayout(event.nativeEvent.layout)}
          />

          <Animated.View style={bottomStyle}>
            {/* Tapping anywhere on the card starts typing. */}
            <Pressable
              accessible={false}
              style={[styles.composer, isInputFocused && styles.composerFocused]}
              onPress={() => inputRef.current?.focus()}
            >
              <TextInput
                ref={inputRef}
                style={[styles.input, regularFont]}
                value={query}
                onChangeText={onChangeQuery}
                onSubmitEditing={submitTypedQuery}
                onFocus={() => {
                  setIsInputFocused(true);
                  onInputFocus();
                }}
                onBlur={() => setIsInputFocused(false)}
                placeholder={isListening ? 'Listening…' : 'Search Pepsi, Coke or anything'}
                placeholderTextColor={colors.aiInkMuted}
                returnKeyType="search"
                maxLength={aiHome.maxQueryLength}
                accessibilityLabel="Search Pepsi, Coke or anything"
              />

              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.actionButton}
                  activeOpacity={0.7}
                  onPress={onVoiceSearch}
                  accessibilityRole="button"
                  accessibilityLabel={isListening ? 'Stop voice input' : 'Voice input'}
                  accessibilityState={{ selected: isListening }}
                >
                  {isListening && <View style={styles.micListening} />}
                  {/* The View keeps the icon above the highlight on web, where absolute views paint last. */}
                  <View>
                    <ThemedSvgXml xml={mic} keepColors={isListening} width={composer.mic.width} height={composer.mic.height} />
                  </View>
                </TouchableOpacity>

                <AiSendButton onPress={submitTypedQuery} />
              </View>
            </Pressable>

            {/* Edge to edge: only the first chip is set in, level with the card above. */}
            <Animated.View style={chipsStyle} aria-hidden={suggestionsCovered}>
              <ScrollView
                horizontal
                style={styles.suggestions}
                contentContainerStyle={styles.suggestionsContent}
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.chipRows}>
                  {SUGGESTION_ROWS.map((row, rowIndex) => (
                    <View key={rowIndex} style={styles.chipRow}>
                      {row.map((chip) => (
                        <TouchableOpacity
                          key={chip.label}
                          style={styles.chipTarget}
                          activeOpacity={0.7}
                          onPress={() => onSubmit(chip.label)}
                          accessibilityRole="button"
                          accessibilityLabel={chip.label}
                        >
                          <View style={[styles.chip, { minWidth: chip.width }]}>
                            <Text style={[styles.chipLabel, mediumFont]}>{chip.label}</Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ))}
                </View>
              </ScrollView>
            </Animated.View>
          </Animated.View>
        </ScrollView>
      </KeyboardSafeView>
    </View>
  );
};

const { composer, chips, text, touchTarget, gutter } = aiHome;
// Vertical padding that grows a 40pt chip into a 44pt touch target.
const chipSlop = (touchTarget - chips.height) / 2;

const useStyles = createThemedStyles((colors) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.aiSkyBottom,
    overflow: 'hidden',
  },
  interRegular: {
    fontFamily: fontFamilies.interRegular,
  },
  interMedium: {
    fontFamily: fontFamilies.interMedium,
  },
  systemMedium: {
    fontWeight: '500',
  },
  scrollContent: {
    flexGrow: 1,
  },
  wordmarkArea: {
    flex: 1,
  },
  composer: {
    height: composer.height,
    marginHorizontal: gutter,
    backgroundColor: colors.surfaceWhite,
    borderRadius: composer.radius,
    borderWidth: 1,
    borderColor: colors.surfaceWhite,
  },
  composerFocused: {
    borderColor: colors.aiInk,
  },
  input: {
    height: composer.inputHeight,
    marginTop: composer.inputTop,
    paddingHorizontal: composer.textInset,
    paddingVertical: 0,
    fontSize: text.size,
    color: colors.aiInk,
    // The focused state is drawn on the surrounding card instead. Width alone does not remove the
    // browser's focus ring: its "auto" style ignores it.
    ...(Platform.OS === 'web' ? { outlineStyle: 'solid', outlineWidth: 0 } : null),
  },
  actions: {
    position: 'absolute',
    right: composer.actionsRight,
    bottom: composer.actionsBottom,
    flexDirection: 'row',
    gap: composer.actionsGap,
  },
  actionButton: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micListening: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.full,
    backgroundColor: colors.accentLime,
  },
  suggestions: {
    flexGrow: 0,
    marginTop: chips.marginTop - chipSlop,
    marginBottom: -chipSlop,
  },
  suggestionsContent: {
    paddingLeft: gutter,
  },
  chipRows: {
    gap: chips.rowGap - chipSlop * 2,
  },
  chipRow: {
    flexDirection: 'row',
    gap: chips.columnGap,
  },
  chipTarget: {
    paddingVertical: chipSlop,
  },
  chip: {
    minHeight: chips.height,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: chips.paddingHorizontal,
    borderRadius: chips.radius,
    backgroundColor: colors.surfaceWhite,
  },
  chipLabel: {
    fontSize: text.chipSize,
    lineHeight: text.chipLineHeight,
    color: colors.aiInk,
    textAlign: 'center',
  },
}));
