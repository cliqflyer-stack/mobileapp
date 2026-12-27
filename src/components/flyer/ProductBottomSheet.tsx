/* eslint-disable react-hooks/refs, react-hooks/set-state-in-effect -- legacy Animated + PanResponder gesture code keeps drag state in refs and syncs sheet state from props; rewriting the gesture layer is out of scope */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  PanResponder,
  Easing,
  ScrollView,
  Linking,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CachedImage } from '../ui/CachedImage';
import { Icon } from '../ui/Icon';
import { Product, LegalLinks } from '../../data/flyerData';
import { createThemedStyles, radii, useTheme, iconSizes } from '../../theme';
import { Button } from '../ui/Button';
import { isWebUrl } from '../../navigation/links';
import { shareDeal } from '../../services/shareDeal';

interface ProductBottomSheetProps {
  product: Product | null;
  legal?: LegalLinks;
  onClose: () => void;
  inList: boolean;
  onToggleList: (product: Product) => void;
  watched: boolean;
  /** True while a change to the watch list is on its way. */
  watchBusy: boolean;
  onToggleWatch: (product: Product) => void;
}

/**
 * Snap points (fractions of the screen height):
 *  - COLLAPSED: 35% of the screen visible on open (summary: image, price, web url or share), or
 *               more when the summary needs it to stay clear of the phone's navigation bar
 *  - EXPANDED:  as tall as the details, so the policy links show without scrolling, up to 90%
 * The sheet itself is 90% tall; translateY moves it between snap points.
 */
/** Share of the screen the sheet covers when it opens. */
export const COLLAPSED_VISIBLE_FRACTION = 0.35;
/** Line between the actions and the details. */
const DETAILS_BORDER = 1;
const MAX_VISIBLE_FRACTION = 0.9;
/** Space under the details where the phone has no home indicator or navigation bar. */
const MIN_BOTTOM_PADDING = 20;

export const ProductBottomSheet: React.FC<ProductBottomSheetProps> = ({
  product,
  legal,
  onClose,
  inList,
  onToggleList,
  watched,
  watchBusy,
  onToggleWatch,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { height: screenHeight } = useWindowDimensions();
  const sheetHeight = Math.round(screenHeight * MAX_VISIBLE_FRACTION);
  const { bottom: safeBottom } = useSafeAreaInsets();
  const bottomPadding = Math.max(safeBottom, MIN_BOTTOM_PADDING);
  /** From the top of the sheet to under the actions, once laid out. */
  const [summaryHeight, setSummaryHeight] = useState(0);
  const collapsedVisible = Math.min(
    sheetHeight,
    Math.max(Math.round(screenHeight * COLLAPSED_VISIBLE_FRACTION), Math.ceil(summaryHeight + safeBottom)),
  );
  const COLLAPSED_Y = sheetHeight - collapsedVisible;
  const HIDDEN_Y = sheetHeight;
  /** The latest snap points, for the drag handlers, which are created only once. */
  const snapY = useRef({ collapsed: COLLAPSED_Y, hidden: HIDDEN_Y });
  snapY.current = { collapsed: COLLAPSED_Y, hidden: HIDDEN_Y };

  const [activeProduct, setActiveProduct] = useState<Product | null>(product);
  const [isExpanded, setIsExpanded] = useState(false);

  const translateY = useRef(new Animated.Value(HIDDEN_Y)).current;
  const currentY = useRef(HIDDEN_Y);
  const dragStartY = useRef(HIDDEN_Y);
  const expandedRef = useRef(false);
  const scrollOffset = useRef(0);
  /** Where the sheet rests when expanded. Set once the details have been measured. */
  const expandedY = useRef(0);
  const detailsTop = useRef(0);
  const detailsHeight = useRef(0);

  useEffect(() => {
    const id = translateY.addListener(({ value }) => {
      currentY.current = value;
    });
    return () => translateY.removeListener(id);
  }, [translateY]);

  const snapTo = (expanded: boolean) => {
    expandedRef.current = expanded;
    setIsExpanded(expanded);
    Animated.spring(translateY, {
      toValue: expanded ? expandedY.current : snapY.current.collapsed,
      friction: 8,
      tension: 65,
      useNativeDriver: true,
    }).start();
  };

  /** Fits the expanded sheet to its details. Longer ones than the sheet can hold scroll. */
  const fitToDetails = () => {
    if (detailsTop.current === 0 || detailsHeight.current === 0) return;
    const needed = detailsTop.current + detailsHeight.current + DETAILS_BORDER + bottomPadding;
    const next = Math.min(COLLAPSED_Y, Math.max(0, Math.floor(sheetHeight - needed)));
    if (next === expandedY.current) return;
    expandedY.current = next;
    if (expandedRef.current) snapTo(true);
  };

  // Open collapsed (35%) on product select; hide when cleared
  useEffect(() => {
    if (product) {
      setActiveProduct(product);
      scrollOffset.current = 0;
      snapTo(false);
    } else {
      expandedRef.current = false;
      setIsExpanded(false);
      Animated.timing(translateY, {
        toValue: HIDDEN_Y,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setActiveProduct(null);
      });
    }
  }, [product, sheetHeight]);

  // The summary was laid out, or a longer name needs more room.
  useEffect(() => {
    if (product && !expandedRef.current) snapTo(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new resting place matters here; opening is handled above
  }, [COLLAPSED_Y]);

  // Drag handling: swipe up expands (collapsed) / swipe down collapses or dismisses.
  // When expanded, the inner ScrollView keeps scrolling; the sheet only takes over
  // a downward pull once the details are scrolled back to the top.
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => {
        if (Math.abs(g.dy) < 6 || Math.abs(g.dy) < Math.abs(g.dx)) return false;
        if (!expandedRef.current) return true;
        return g.dy > 0 && scrollOffset.current <= 0;
      },
      onPanResponderGrant: () => {
        dragStartY.current = currentY.current;
      },
      onPanResponderMove: (_, g) => {
        const y = Math.max(expandedY.current, Math.min(snapY.current.hidden, dragStartY.current + g.dy));
        translateY.setValue(y);
      },
      onPanResponderRelease: (_, g) => {
        const y = Math.max(expandedY.current, Math.min(snapY.current.hidden, dragStartY.current + g.dy));
        const projected = y + g.vy * 120;
        const target = [expandedY.current, snapY.current.collapsed, snapY.current.hidden].reduce((best, p) =>
          Math.abs(p - projected) < Math.abs(best - projected) ? p : best
        );
        if (target === snapY.current.hidden) {
          onClose();
        } else {
          snapTo(target === expandedY.current);
        }
      },
      onPanResponderTerminate: () => snapTo(expandedRef.current),
    })
  ).current;

  if (!activeProduct && !product) return null;

  const displayProduct = product || activeProduct;
  if (!displayProduct) return null;

  // Either price is null when the flyer shows the product without one.
  const { offerPrice, regularPrice, webUrl } = displayProduct;
  const discountPercent =
    offerPrice !== null && regularPrice !== null && regularPrice > 0
      ? Math.max(0, Math.round((1 - offerPrice / regularPrice) * 100))
      : 0;

  const options = displayProduct.options ?? [];

  // Without a price there is nothing to compare a later one with.
  const canWatch = watched || offerPrice !== null || regularPrice !== null;

  const openLink = (url?: string | null) => {
    if (url) Linking.openURL(url).catch(() => {});
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffset.current = e.nativeEvent.contentOffset.y;
  };

  return (
    <Animated.View
      style={[
        styles.sheetWrapper,
        { height: sheetHeight, transform: [{ translateY }] },
      ]}
      pointerEvents={product ? 'auto' : 'none'}
    >
      <View style={[styles.sheetContainer, { paddingBottom: bottomPadding }]} {...panResponder.panHandlers}>
        {/* Drag handle: tap to expand or collapse */}
        <TouchableOpacity
          style={styles.handleHitArea}
          activeOpacity={0.7}
          onPress={() => snapTo(!expandedRef.current)}
          accessibilityLabel={isExpanded ? 'Collapse product details' : 'Expand product details'}
        >
          <View style={styles.handleBar} />
        </TouchableOpacity>

        {/* Header Row */}
        <View style={styles.headerRow}>
          <View style={styles.titleMeta}>
            <Text style={styles.categoryBrandText}>
              {[displayProduct.brand, displayProduct.category].filter(Boolean).join(' · ').toUpperCase()}
            </Text>
            <Text style={styles.productTitleText} numberOfLines={2}>
              {displayProduct.name}
            </Text>
          </View>

          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.7}
            style={styles.closeButton}
            accessibilityLabel="Close product details"
          >
            <Icon name="x" size={iconSizes.control} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Summary row (always visible at 35%) */}
        <View style={styles.bodyRow}>
          <View style={styles.imageCard}>
            {/* The key drops the previous product's picture while this one loads. */}
            <CachedImage
              key={displayProduct.id}
              source={displayProduct.image}
              style={styles.productImage}
              contentFit="contain"
            />
          </View>

          <View style={styles.detailsColumn}>
            <Text style={styles.descriptionText} numberOfLines={isExpanded ? undefined : 2}>
              {displayProduct.description}
            </Text>

            <View style={styles.priceRow}>
              <Text style={styles.offerPriceText}>
                {offerPrice !== null ? `$${offerPrice.toFixed(2)}` : 'See in store'}
              </Text>
              {offerPrice !== null && regularPrice !== null && regularPrice > offerPrice && (
                <Text style={styles.regularPriceText}>${regularPrice.toFixed(2)}</Text>
              )}
              {discountPercent > 0 && (
                <View style={styles.discountBadge}>
                  <Text style={styles.discountBadgeText}>{discountPercent}% OFF</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Actions (always visible at 35%) */}
        <View style={styles.actionsFooter}>
          <View style={styles.primaryAction}>
            {isWebUrl(webUrl) ? (
              <Button label="Web url" iconName="external-link" onPress={() => openLink(webUrl)} />
            ) : (
              <Button
                label="Share Deal"
                iconName="share"
                onPress={() => shareDeal(displayProduct.id, displayProduct.name)}
              />
            )}
          </View>

          <TouchableOpacity
            onPress={() => onToggleList(displayProduct)}
            activeOpacity={0.7}
            style={[styles.iconAction, inList && styles.iconActionOn]}
            accessibilityRole="button"
            accessibilityLabel={inList ? 'Remove from shopping list' : 'Add to shopping list'}
            accessibilityState={{ selected: inList }}
          >
            <Icon name={inList ? 'check' : 'plus'} size={iconSizes.action} color={inList ? colors.textOnLime : colors.primaryDark} />
          </TouchableOpacity>
        </View>

        {/* Details: revealed when the sheet expands */}
        <ScrollView
          style={styles.detailsScroll}
          contentContainerStyle={styles.detailsContent}
          scrollEnabled={isExpanded}
          onScroll={handleScroll}
          onLayout={(e) => {
            detailsTop.current = e.nativeEvent.layout.y;
            if (!expandedRef.current) setSummaryHeight(e.nativeEvent.layout.y);
            fitToDetails();
          }}
          onContentSizeChange={(_, height) => {
            detailsHeight.current = height;
            fitToDetails();
          }}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Text style={styles.sectionTitle}>Product details</Text>
          <View style={styles.infoGrid}>
            <InfoRow label="Brand" value={displayProduct.brand} />
            <InfoRow label="Category" value={displayProduct.category} />
            <InfoRow label="Unit" value={displayProduct.unit} />
            <InfoRow label="SKU" value={displayProduct.sku} />
            <InfoRow label="UPC" value={displayProduct.upc} />
          </View>

          {options.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Options</Text>
              <View style={styles.infoGrid}>
                {options.map((o, i) => (
                  <InfoRow key={`${o.label}-${i}`} label={o.label} value={o.value} />
                ))}
              </View>
            </>
          )}

          {!!displayProduct.description && (
            <>
              <Text style={styles.sectionTitle}>About this item</Text>
              <Text style={styles.fullDescription}>{displayProduct.description}</Text>
            </>
          )}

          {/* Watch list: follows the product's price */}
          <Button
            label={watched ? 'On your watch list' : canWatch ? 'Add to watch list' : 'No price to watch'}
            accessibilityLabel={watched ? 'On your watch list. Remove it' : undefined}
            iconName={watched ? 'check' : 'heart'}
            variant={watched ? 'selected' : 'outline'}
            loading={watchBusy}
            disabled={!canWatch}
            onPress={() => onToggleWatch(displayProduct)}
          />

          <View style={styles.legalRow}>
            <TouchableOpacity
              onPress={() => openLink(legal?.privacyPolicyUrl)}
              disabled={!legal?.privacyPolicyUrl}
              activeOpacity={0.7}
              accessibilityLabel="Open privacy policy"
            >
              <Text style={[styles.legalLink, !legal?.privacyPolicyUrl && styles.legalLinkDisabled]}>
                Privacy Policy
              </Text>
            </TouchableOpacity>
            <Text style={styles.legalDot}>·</Text>
            <TouchableOpacity
              onPress={() => openLink(legal?.termsUrl)}
              disabled={!legal?.termsUrl}
              activeOpacity={0.7}
              accessibilityLabel="Open terms and conditions"
            >
              <Text style={[styles.legalLink, !legal?.termsUrl && styles.legalLinkDisabled]}>
                Terms &amp; Conditions
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </Animated.View>
  );
};

const InfoRow: React.FC<{ label: string; value?: string | null }> = ({ label, value }) => {
                                                                      const styles = useStyles();
                                                                      return (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value && value.length > 0 ? value : '—'}</Text>
  </View>
);
                                                                    };

const useStyles = createThemedStyles((colors) => ({
  sheetWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
  },
  sheetContainer: {
    flex: 1,
    backgroundColor: colors.surfaceWhite,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: 20,
    paddingTop: 8,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 16,
  },
  handleHitArea: {
    width: '100%',
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.sheetHandle,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  titleMeta: {
    flex: 1,
    marginRight: 12,
  },
  categoryBrandText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  productTitleText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primaryDark,
    lineHeight: 23,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 18,
  },
  imageCard: {
    width: 90,
    height: 90,
    borderRadius: 16,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  detailsColumn: {
    flex: 1,
    gap: 8,
  },
  descriptionText: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.textSecondary,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  offerPriceText: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.primary,
  },
  regularPriceText: {
    fontSize: 13,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  discountBadge: {
    backgroundColor: colors.dealChipBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  discountBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.dealChipText,
  },
  actionsFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  primaryAction: {
    flex: 1,
  },
  iconAction: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceWhite,
  },
  iconActionOn: {
    borderColor: colors.accentLime,
    backgroundColor: colors.accentLime,
  },
  detailsScroll: {
    flex: 1,
    marginTop: 18,
    borderTopWidth: DETAILS_BORDER,
    borderTopColor: colors.borderSubtle,
  },
  detailsContent: {
    paddingTop: 14,
    paddingBottom: 24,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primaryDark,
    marginTop: 6,
  },
  infoGrid: {
    gap: 6,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  infoLabel: {
    fontSize: 12,
    color: colors.textMuted,
  },
  infoValue: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
    maxWidth: '60%',
    textAlign: 'right',
  },
  fullDescription: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  legalLink: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  legalLinkDisabled: {
    color: colors.textMuted,
    textDecorationLine: 'none',
  },
  legalDot: {
    fontSize: 11,
    color: colors.textMuted,
  },
}));
