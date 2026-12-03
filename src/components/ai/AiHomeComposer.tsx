import React, { useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { useFonts } from 'expo-font';
// Per-weight imports keep the other Inter faces out of the app bundle.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { aiHome, colors, fontFamilies } from '../../theme';
import { AiHomeBackground } from './AiHomeBackground';
import * as icons from './aiHomeSvgs';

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
  onBack: () => void;
  onVoiceSearch: () => void;
}

// AI Home (Figma 67:1435)
export const AiHomeComposer: React.FC<AiHomeComposerProps> = ({
  query,
  onChangeQuery,
  onSubmit,
  onBack,
  onVoiceSearch,
}) => {
  const insets = useSafeAreaInsets();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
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

  const handleAddItem = () => {
    const trimmed = query.trim().replace(/,$/, '');
    if (trimmed) {
      onChangeQuery(`${trimmed}, `);
    }
    inputRef.current?.focus();
  };

  const paddingTop = Math.max(insets.top, aiHome.statusBarHeight) + aiHome.backTopGap;
  const paddingBottom =
    Math.max(insets.bottom, aiHome.homeIndicatorHeight) + aiHome.bottomGap;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <AiHomeBackground />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.wordmarkArea}>
          <Image
            source={require('../../../assets/images/ai/home/wordmark.png')}
            style={styles.wordmark}
            resizeMode="contain"
            accessibilityRole="image"
            accessibilityLabel="the Swippe"
          />
        </View>

        <View style={[styles.bottomBlock, { paddingBottom }]}>
          <View style={styles.composer}>
            <View style={[styles.inputBox, isInputFocused && styles.inputBoxFocused]}>
              <TextInput
                ref={inputRef}
                style={[styles.input, regularFont]}
                value={query}
                onChangeText={onChangeQuery}
                onSubmitEditing={submitTypedQuery}
                onFocus={() => setIsInputFocused(true)}
                onBlur={() => setIsInputFocused(false)}
                placeholder="Search Pepsi, Coke or anything"
                placeholderTextColor={colors.aiInkMuted}
                returnKeyType="search"
                accessibilityLabel="Search Pepsi, Coke or anything"
              />
              <TouchableOpacity
                style={styles.searchButton}
                activeOpacity={0.7}
                onPress={submitTypedQuery}
                accessibilityRole="button"
                accessibilityLabel="Search"
              >
                <SvgXml xml={icons.searchSparkle} style={styles.searchIcon} />
              </TouchableOpacity>
            </View>

            <View style={styles.toolbar}>
              <TouchableOpacity
                style={styles.quickSuggestion}
                activeOpacity={0.7}
                onPress={() => setShowSuggestions((visible) => !visible)}
                accessibilityRole="button"
                accessibilityLabel="Quick Suggestion"
                accessibilityState={{ expanded: showSuggestions }}
              >
                <SvgXml xml={icons.quickSuggestion} style={styles.quickIcon} />
                <Text style={[styles.quickLabel, mediumFont]} numberOfLines={1}>
                  Quick Suggestion
                </Text>
                <SvgXml xml={icons.chevronDown} style={styles.dropdownIcon} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.addButton}
                activeOpacity={0.7}
                onPress={handleAddItem}
                accessibilityRole="button"
                accessibilityLabel="Add shopping item"
              >
                <SvgXml xml={icons.plus} style={styles.addIcon} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.micButton}
                activeOpacity={0.7}
                onPress={onVoiceSearch}
                accessibilityRole="button"
                accessibilityLabel="Voice search"
              >
                <SvgXml xml={icons.mic} style={styles.micIcon} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.suggestions}>
            {showSuggestions && (
              <ScrollView
                horizontal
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
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Rendered last so it stays above the flexible content */}
      <TouchableOpacity
        style={[styles.backButton, { top: paddingTop }]}
        activeOpacity={0.7}
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Back to shopping"
      >
        <SvgXml xml={icons.chevronLeft} style={styles.backIcon} />
      </TouchableOpacity>
    </View>
  );
};

const { composer, chips, text, touchTarget, wordmark, gutter } = aiHome;
// Vertical padding that grows a 40pt chip into a 44pt touch target.
const chipSlop = (touchTarget - chips.height) / 2;

// Icon offsets reproduce each glyph's position inside its Figma icon frame.
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.aiSkyBottom,
    overflow: 'hidden',
  },
  flex: {
    flex: 1,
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
  backButton: {
    position: 'absolute',
    left: gutter,
    width: touchTarget,
    height: touchTarget,
    borderRadius: aiHome.backRadius,
    backgroundColor: colors.aiBackButton,
  },
  backIcon: {
    position: 'absolute',
    ...aiHome.iconOffsets.backIcon,
  },
  wordmarkArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    width: wordmark.width,
    height: wordmark.height,
    maxHeight: '100%',
    transform: [{ translateX: wordmark.offsetX }, { translateY: wordmark.offsetY }],
  },
  bottomBlock: {
    paddingHorizontal: gutter,
  },
  composer: {
    backgroundColor: colors.aiComposer,
    borderRadius: composer.radius,
    padding: composer.inset,
  },
  inputBox: {
    minHeight: composer.inputHeight,
    justifyContent: 'center',
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.aiInputBorder,
    borderRadius: composer.inputRadius,
    overflow: 'hidden',
  },
  inputBoxFocused: {
    borderColor: colors.aiInk,
  },
  input: {
    alignSelf: 'stretch',
    minHeight: composer.inputHeight - 2,
    paddingLeft: composer.textLeft,
    paddingRight: composer.textRight,
    paddingVertical: 0,
    fontSize: text.size,
    color: colors.aiInk,
    // The focused state is drawn on the surrounding box instead.
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
  },
  searchButton: {
    position: 'absolute',
    left: 4,
    top: 8,
    width: touchTarget,
    height: touchTarget,
  },
  searchIcon: {
    position: 'absolute',
    ...aiHome.iconOffsets.searchIcon,
  },
  toolbar: {
    height: composer.toolbarHeight,
  },
  quickSuggestion: {
    position: 'absolute',
    left: 4,
    top: 2,
    width: 232,
    height: touchTarget,
  },
  quickIcon: {
    position: 'absolute',
    ...aiHome.iconOffsets.quickIcon,
  },
  quickLabel: {
    position: 'absolute',
    left: 45,
    top: 14,
    width: 166,
    fontSize: text.size,
    lineHeight: text.lineHeight,
    color: colors.aiInk,
  },
  dropdownIcon: {
    position: 'absolute',
    ...aiHome.iconOffsets.dropdownIcon,
  },
  addButton: {
    position: 'absolute',
    right: 49,
    top: 2,
    width: touchTarget,
    height: touchTarget,
  },
  addIcon: {
    position: 'absolute',
    ...aiHome.iconOffsets.addIcon,
  },
  micButton: {
    position: 'absolute',
    right: 3,
    top: 2,
    width: touchTarget,
    height: touchTarget,
  },
  micIcon: {
    position: 'absolute',
    ...aiHome.iconOffsets.micIcon,
  },
  suggestions: {
    marginTop: chips.marginTop - chipSlop,
    marginBottom: -chipSlop,
    minHeight: chips.height * 2 + chips.rowGap + chipSlop * 2,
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
});
