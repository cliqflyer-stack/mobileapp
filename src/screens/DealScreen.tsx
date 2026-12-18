import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { SvgXml } from 'react-native-svg';
import * as icons from '../components/home/homeIcons';
import { Button } from '../components/ui/Button';
import { CachedImage } from '../components/ui/CachedImage';
import { CalloutCard } from '../components/ui/CalloutCard';
import { ScreenWrapper } from '../components/ui/ScreenWrapper';
import { useShoppingList } from '../context/ShoppingListContext';
import { useWatchlist } from '../context/WatchlistContext';
import { longDate } from '../data/dates';
import { DealDetails, DealOffer, offerAsListItem } from '../data/dealData';
import { formatPrice, unitLabel } from '../data/listData';
import { useInterFonts } from '../hooks/useInterFonts';
import { useNearestStore } from '../hooks/useNearestStore';
import { ApiError } from '../services/http';
import { getDeal } from '../services/offersApi';
import { shareDeal } from '../services/shareDeal';
import { colors, radii, search as sizes, spacing } from '../theme';

interface DealScreenProps {
  productId: string;
  flyerId: string;
  /** What the previous screen already knew, shown while the details load. */
  preview?: DealOffer;
  cityId?: string;
  onBack: () => void;
  /** Watching a price needs an account. */
  onSignIn: () => void;
  onOpenFlyer: (flyerId: string, productId: string) => void;
  onOpenMap: (storeId: string) => void;
}

interface InfoRowProps {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  detail: string;
  action?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
}

const InfoRow: React.FC<InfoRowProps> = ({ icon, title, detail, action, onPress, accessibilityLabel }) => {
  const fonts = useInterFonts();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.7}
      style={styles.infoRow}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel ?? `${title}, ${detail}`}
    >
      <View style={styles.infoIcon}>
        <Feather name={icon} size={18} color={colors.primaryDark} />
      </View>
      <View style={styles.infoText}>
        <Text style={[styles.infoTitle, fonts.semiBold]}>{title}</Text>
        <Text style={[styles.infoDetail, fonts.regular]}>{detail}</Text>
      </View>
      {action ? (
        <Text style={[styles.infoAction, fonts.semiBold]}>{action}</Text>
      ) : onPress ? (
        <Feather name="chevron-right" size={16} color={colors.primary} />
      ) : null}
    </TouchableOpacity>
  );
};

/** "$0.54 / can · $1.52 / L" */
function unitPriceText({ unitPrice }: DealDetails): string | null {
  if (!unitPrice) return null;
  const { each, measure } = unitPrice;
  return [each, measure]
    .filter((part) => part !== null)
    .map((part) => `${formatPrice(part.cents)} / ${part.label}`)
    .join(' · ');
}

/** Deal details (Figma 8:28437). */
export const DealScreen: React.FC<DealScreenProps> = ({
  productId,
  flyerId,
  preview,
  cityId,
  onBack,
  onSignIn,
  onOpenFlyer,
  onOpenMap,
}) => {
  const fonts = useInterFonts();
  const list = useShoppingList();
  const watches = useWatchlist();
  const nearestStore = useNearestStore(cityId);
  const [details, setDetails] = useState<DealDetails | null>(null);
  const [failure, setFailure] = useState<'gone' | 'unreachable' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getDeal(productId, flyerId, controller.signal).then(
      (deal) => !controller.signal.aborted && setDetails(deal),
      (err) => {
        if (controller.signal.aborted) return;
        setFailure(err instanceof ApiError && err.code === 'OFFER_NOT_FOUND' ? 'gone' : 'unreachable');
      },
    );
    return () => controller.abort();
  }, [productId, flyerId, attempt]);

  const retry = () => {
    setFailure(null);
    setAttempt((n) => n + 1);
  };

  const offer: DealOffer | null = failure === 'gone' ? null : (details ?? preview ?? null);

  const header = (
    <View style={styles.nav}>
      <TouchableOpacity
        onPress={onBack}
        activeOpacity={0.7}
        style={styles.navButton}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Feather name="arrow-left" size={20} color={colors.primaryDark} />
      </TouchableOpacity>
      <Text style={[styles.eyebrow, fonts.semiBold]}>DEAL DETAILS</Text>
      {offer ? (
        <TouchableOpacity
          onPress={() => void shareDeal(offer.productId, offer.name)}
          activeOpacity={0.7}
          style={styles.navButton}
          accessibilityRole="button"
          accessibilityLabel="Share deal"
        >
          <Ionicons name="share-outline" size={20} color={colors.primaryDark} />
        </TouchableOpacity>
      ) : (
        <View style={styles.navButton} />
      )}
    </View>
  );

  if (!offer) {
    return (
      <ScreenWrapper header={header} contentContainerStyle={styles.content}>
        {failure === 'gone' ? (
          <>
            <CalloutCard
              iconName="pricetag-outline"
              title="This deal isn't available"
              subtitle="Its flyer has been taken down."
            />
            <Button label="Go back" variant="secondary" onPress={onBack} />
          </>
        ) : failure ? (
          <>
            <CalloutCard
              iconName="cloud-offline-outline"
              title="Couldn't load this deal"
              subtitle="Check your connection and try again."
            />
            <Button label="Try again" variant="secondary" onPress={retry} />
          </>
        ) : (
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={styles.loading}
            accessibilityLabel="Loading deal"
          />
        )}
      </ScreenWrapper>
    );
  }

  const { priceCents, regularPriceCents, merchantName } = offer;
  const saveCents = priceCents !== null && regularPriceCents !== null ? regularPriceCents - priceCents : null;
  const ended = details?.offerStatus === 'ended';
  const size = [unitLabel(offer.unit), offer.brand].filter(Boolean).join(' · ');
  const perUnit = details && unitPriceText(details);
  const place = nearestStore(offer);
  const city = place?.store.city.trim() ?? offer.city?.trim();

  const inList = list.has(offer.productId);
  const watched = watches.find(offer.productId);
  // Without a price there is nothing to compare a later one with.
  const canSave = Boolean(watched) || priceCents !== null;

  const toggleSave = async () => {
    if (!watches.signedIn) return onSignIn();
    setSaving(true);
    await (watched ? watches.unwatch(watched.id) : watches.watch(offer.productId));
    setSaving(false);
  };

  return (
    <ScreenWrapper header={header} contentContainerStyle={styles.content}>
      <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
        {offer.name}
      </Text>

      <View style={styles.hero}>
        <CachedImage
          source={{ uri: offer.imageUrl }}
          style={styles.heroImage}
          contentFit="contain"
          accessibilityLabel={offer.name}
        />
        {saveCents !== null && !ended ? (
          <View style={styles.saveTag}>
            <Text style={[styles.saveTagText, fonts.semiBold]}>SAVE {formatPrice(saveCents)}</Text>
          </View>
        ) : null}
      </View>

      {ended ? (
        <View style={styles.notice} accessibilityRole="alert">
          <Feather name="clock" size={16} color={colors.primaryDark} />
          <Text style={[styles.noticeText, fonts.semiBold]}>This deal has ended. The price is no longer valid.</Text>
        </View>
      ) : failure ? (
        <TouchableOpacity onPress={retry} activeOpacity={0.7} style={styles.notice} accessibilityRole="button">
          <Feather name="wifi-off" size={16} color={colors.primaryDark} />
          <Text style={[styles.noticeText, fonts.semiBold]}>Some details couldn&apos;t load. Tap to try again.</Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.priceRow}>
        {priceCents === null ? (
          <Text style={[styles.noPrice, fonts.bold]}>See flyer for price</Text>
        ) : (
          <Text style={[styles.price, fonts.extraBold]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.4}>
            {formatPrice(priceCents)}
          </Text>
        )}
        {details?.isLowest ? (
          <View
            style={styles.lowest}
            accessible
            accessibilityLabel={`Lowest price of ${details.compared} stores with this product`}
          >
            <Text style={[styles.lowestText, fonts.semiBold]}>Lowest price</Text>
          </View>
        ) : null}
      </View>
      {regularPriceCents !== null ? (
        <Text
          style={[styles.regular, fonts.regular]}
          accessibilityLabel={`Regular price ${formatPrice(regularPriceCents)}`}
        >
          Regular {formatPrice(regularPriceCents)} {offer.currency}
        </Text>
      ) : null}

      {size ? <Text style={[styles.size, fonts.semiBold]}>{size}</Text> : null}
      {perUnit ? (
        <Text style={[styles.perUnit, fonts.regular]}>
          {perUnit} · {offer.currency}
        </Text>
      ) : null}
      {details?.description ? (
        <Text style={[styles.description, fonts.regular]}>{details.description}</Text>
      ) : null}

      <View style={styles.info}>
        <InfoRow
          icon="map-pin"
          title={[merchantName, city].filter(Boolean).join(' · ')}
          detail={
            place?.distance
              ? `${place.distance} away`
              : (place?.store.address ?? 'Check the flyer for participating stores')
          }
          action={place ? 'Map' : undefined}
          onPress={place ? () => onOpenMap(place.store.id) : undefined}
          accessibilityLabel={place ? `${place.store.name}, ${place.store.address}. Show on the map` : undefined}
        />
        <InfoRow
          icon="calendar"
          title={offer.validTo ? `${ended ? 'Ended' : 'Ends'} ${longDate(offer.validTo)}` : 'No end date given'}
          detail={`From the ${merchantName} flyer`}
          onPress={() => onOpenFlyer(offer.flyerId, offer.productId)}
          accessibilityLabel={`${offer.validTo ? `${ended ? 'Ended' : 'Ends'} ${longDate(offer.validTo)}. ` : ''}Open the ${merchantName} flyer`}
        />
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={() => void toggleSave()}
          disabled={saving || !canSave}
          activeOpacity={0.7}
          style={[styles.action, styles.save, watched && styles.saved, !canSave && styles.off]}
          accessibilityRole="button"
          accessibilityLabel={
            watched ? 'Remove from the watch list' : canSave ? 'Save to the watch list' : 'No price to watch'
          }
          accessibilityState={{ selected: Boolean(watched), busy: saving, disabled: saving || !canSave }}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <>
              <Ionicons name={watched ? 'heart' : 'heart-outline'} size={16} color={colors.primaryDark} />
              <Text style={[styles.saveText, fonts.semiBold]}>{watched ? 'Saved' : 'Save'}</Text>
            </>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => (inList ? list.remove(offer.productId) : list.add(offerAsListItem(offer)))}
          disabled={ended && !inList}
          activeOpacity={0.85}
          style={[styles.action, styles.add, inList && styles.added, ended && !inList && styles.off]}
          accessibilityRole="button"
          accessibilityLabel={inList ? 'On your list. Remove it' : 'Add to list'}
          accessibilityState={{ selected: inList, disabled: ended && !inList }}
        >
          <Feather
            name={inList ? 'check' : 'plus'}
            size={18}
            color={inList ? colors.primaryDark : colors.textInverse}
          />
          <Text style={[styles.addText, fonts.semiBold, inList && styles.addedText]}>
            {inList ? 'On your list' : 'Add to list'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.note}>
        <SvgXml xml={icons.info} />
        <Text style={[styles.noteText, fonts.regular]}>
          Prices in CAD and can change. Check availability and price in store before you buy.
        </Text>
      </View>
      <View style={styles.dockSpacer} />
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: sizes.gutter,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // Lines the icons, not their touch areas, up with the page margin.
    paddingHorizontal: sizes.gutter - spacing.md,
  },
  navButton: {
    width: sizes.touch,
    height: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: sizes.type.tiny,
    color: colors.textMutedDark,
  },
  loading: {
    marginTop: spacing['5xl'],
  },
  title: {
    fontSize: sizes.type.title,
    letterSpacing: -0.5,
    color: colors.primaryDark,
    marginBottom: spacing.lg,
  },
  hero: {
    height: sizes.hero,
    padding: spacing['2xl'],
    borderRadius: radii['2xl'],
    backgroundColor: colors.sageContainer,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  saveTag: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.lg,
    minHeight: sizes.tagHeight,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: radii.full,
    backgroundColor: colors.accentLime,
  },
  saveTagText: {
    fontSize: sizes.type.tiny,
    color: colors.primaryDark,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: sizes.touch,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: colors.accentLimeLight,
  },
  noticeText: {
    flex: 1,
    fontSize: sizes.type.small,
    color: colors.primaryDark,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  price: {
    flexShrink: 1,
    fontSize: sizes.type.heroPrice,
    letterSpacing: -1,
    color: colors.primaryDark,
  },
  noPrice: {
    flexShrink: 1,
    fontSize: sizes.type.heading,
    color: colors.primaryDark,
  },
  lowest: {
    minHeight: sizes.tagHeight,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
  },
  lowestText: {
    fontSize: sizes.type.tiny,
    color: colors.textInverse,
  },
  regular: {
    fontSize: sizes.type.small,
    color: colors.textMutedDark,
    textDecorationLine: 'line-through',
  },
  size: {
    marginTop: spacing.lg,
    fontSize: 15,
    color: colors.primaryDark,
  },
  perUnit: {
    marginTop: spacing.md,
    fontSize: sizes.type.small,
    color: colors.textMutedDark,
  },
  description: {
    marginTop: spacing.md,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  info: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii['2xl'],
    backgroundColor: colors.surfaceWhite,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 74,
    paddingVertical: spacing.sm,
  },
  infoIcon: {
    width: sizes.iconTile,
    height: sizes.iconTile,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sageContainer,
  },
  infoText: {
    flex: 1,
    gap: spacing.xs,
  },
  infoTitle: {
    fontSize: sizes.type.body,
    color: colors.primaryDark,
  },
  infoDetail: {
    fontSize: sizes.type.small,
    color: colors.textMutedDark,
  },
  infoAction: {
    fontSize: 13,
    color: colors.primary,
  },
  // The buttons keep their labels whole and wrap when the text is large.
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 18,
  },
  action: {
    minHeight: sizes.action,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
  },
  save: {
    minWidth: 106,
    borderWidth: 1,
    borderColor: colors.borderButton,
    backgroundColor: colors.surfaceWhite,
  },
  saved: {
    borderColor: colors.accentLime,
    backgroundColor: colors.accentLime,
  },
  saveText: {
    fontSize: sizes.type.body,
    color: colors.primaryDark,
  },
  add: {
    flexGrow: 1,
    backgroundColor: colors.primary,
  },
  added: {
    backgroundColor: colors.accentLime,
  },
  addText: {
    fontSize: sizes.type.body,
    color: colors.textInverse,
  },
  addedText: {
    color: colors.primaryDark,
  },
  off: {
    opacity: 0.45,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  noteText: {
    flex: 1,
    fontSize: sizes.type.tiny,
    lineHeight: 15,
    color: colors.textMutedDark,
  },
  dockSpacer: {
    height: 80,
  },
});
