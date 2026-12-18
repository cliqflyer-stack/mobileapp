import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Linking, ActivityIndicator } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../theme';
import {
  AppHeader,
  Button,
  Input,
  CityListCard,
  CityData,
  FormMessage,
  ScreenWrapper,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/authApi';
import {
  City,
  DetectResult,
  FALLBACK_CITIES,
  detectCity,
  fetchCities,
  getPermission,
  loadSavedCity,
  resolvePostalCode,
  saveCity,
} from '../services/location';
import { formatPostalCode, isValidPostalCode } from '../services/validation';

interface NeighborhoodScreenProps {
  onBack: () => void;
  /** Called once the choice is saved. */
  onExplore: (city: City) => void;
}

type Notice = { tone: 'error' | 'info'; message: string; openSettings?: boolean } | null;

export const NeighborhoodScreen: React.FC<NeighborhoodScreenProps> = ({ onBack, onExplore }) => {
  const { user, status: authStatus } = useAuth();
  const [cities, setCities] = useState<City[]>(FALLBACK_CITIES);
  const [selectedId, setSelectedId] = useState<string>(FALLBACK_CITIES[0].id);
  const [postalCode, setPostalCode] = useState('');
  const [postalError, setPostalError] = useState<string | undefined>();
  const [detecting, setDetecting] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  // Only the newest lookup may change the selection: slow replies must not overwrite a newer pick.
  const lookupId = useRef(0);

  const choose = useCallback((city: City) => {
    // A city the list does not know yet (list still loading, or offline) is added so it shows up.
    setCities((prev) => (prev.some((c) => c.id === city.id) ? prev : [city, ...prev]));
    setSelectedId(city.id);
  }, []);

  const applyResult = useCallback(
    (result: DetectResult, source: 'gps' | 'postal') => {
      if (result.status === 'ok') {
        choose(result.city);
        setNotice(null);
        setPostalError(undefined);
        return;
      }
      if (result.status === 'outside') {
        const message = "We don't cover that area yet. Pick one of the cities below.";
        if (source === 'postal') setPostalError(message);
        else setNotice({ tone: 'info', message });
        return;
      }
      if (result.status === 'denied') {
        setNotice({
          tone: 'info',
          message: result.canAskAgain
            ? 'Location is off. Pick a city or enter a postal code instead.'
            : 'Location is turned off for Swippe. Turn it on in Settings, or pick a city below.',
          openSettings: !result.canAskAgain,
        });
        return;
      }
      if (source === 'postal') setPostalError(result.message);
      else setNotice({ tone: 'error', message: result.message });
    },
    [choose],
  );

  // On open: load the city list and the saved choice, and if location is already allowed,
  // quietly pick the nearest city. The permission prompt only ever comes from the button.
  useEffect(() => {
    let active = true;
    (async () => {
      const [list, saved] = await Promise.all([fetchCities(), loadSavedCity()]);
      if (!active) return;
      setCities(list);
      if (saved) {
        choose(saved);
        return;
      }
      const permission = await getPermission().catch(() => ({ granted: false, canAskAgain: true }));
      if (!active || !permission.granted) return;
      setDetecting(true);
      const id = ++lookupId.current;
      const result = await detectCity({ ask: false }).catch(
        (): DetectResult => ({ status: 'unavailable', message: '' }),
      );
      if (!active) return;
      setDetecting(false);
      // A failed silent detection stays quiet: the list is right there.
      if (id === lookupId.current && result.status === 'ok') choose(result.city);
    })();
    return () => {
      active = false;
    };
  }, [choose]);

  const onUseLocation = async () => {
    setNotice(null);
    setPostalError(undefined);
    setDetecting(true);
    const id = ++lookupId.current;
    const result = await detectCity({ ask: true }).catch(
      (): DetectResult => ({ status: 'unavailable', message: "We couldn't get your location. Pick a city or enter a postal code." }),
    );
    setDetecting(false);
    if (id === lookupId.current) applyResult(result, 'gps');
  };

  const lookupPostal = useCallback(
    async (formatted: string) => {
      const id = ++lookupId.current;
      setResolving(true);
      const result = await resolvePostalCode(formatted);
      if (id !== lookupId.current) return;
      setResolving(false);
      applyResult(result, 'postal');
    },
    [applyResult],
  );

  const onPostalChange = (raw: string) => {
    const formatted = formatPostalCode(raw);
    setPostalCode(formatted);
    setNotice(null);
    if (formatted.length < 7) {
      setPostalError(undefined);
      return;
    }
    if (!isValidPostalCode(formatted)) {
      setPostalError('Enter a valid Canadian postal code, like L3R 0G5.');
      return;
    }
    setPostalError(undefined);
    lookupPostal(formatted);
  };

  const onPostalSubmit = () => {
    if (postalCode.length === 0) return;
    if (!isValidPostalCode(postalCode)) {
      setPostalError('Enter a valid Canadian postal code, like L3R 0G5.');
      return;
    }
    lookupPostal(postalCode);
  };

  const selectedCity = cities.find((c) => c.id === selectedId) ?? cities[0];

  const onExplorePress = async () => {
    setSaving(true);
    await saveCity(selectedCity);
    // The account copy lets the choice follow the person to a new device. If it fails the
    // local choice still stands, so it never blocks them.
    if (authStatus === 'signedIn' && user) authApi.setCity(selectedCity.id).catch(() => undefined);
    setSaving(false);
    onExplore(selectedCity);
  };

  const cityRows: CityData[] = cities.map((c) => ({
    id: c.id,
    name: c.name,
    description:
      c.id === selectedId
        ? c.storeCount
          ? `Selected \u2022 ${c.storeCount} ${c.storeCount === 1 ? 'store' : 'stores'} with flyers`
          : 'Selected'
        : 'Explore offers in this city',
  }));

  return (
    <ScreenWrapper>
      {/* Top Header with SET YOUR NEIGHBOURHOOD and More icon */}
      <AppHeader
        showLogo={false}
        onBack={onBack}
        title="SET YOUR NEIGHBOURHOOD"
        rightAction="more"
        onRightPress={() => {}}
      />

      {/* Main Heading */}
      <View style={styles.titleSection}>
        <Text style={styles.titleText}>Savings start</Text>
        <Text style={styles.titleText}>close to home.</Text>
      </View>

      {/* Prominent Lime Squircle Pin Badge */}
      <View style={styles.badgeContainer}>
        <View style={styles.squircleBadge}>
          {detecting ? (
            <ActivityIndicator color={colors.primaryDark} />
          ) : (
            <Ionicons name="location-outline" size={38} color={colors.primaryDark} />
          )}
        </View>
      </View>

      {/* Subtitle description */}
      <Text style={styles.descriptionText}>
        Choose a city to discover flyers and compare local offers. You can switch anytime.
      </Text>

      {/* "Use my current location" GPS Button */}
      <Button
        label="Use my current location"
        variant="secondary"
        iconName="locate-outline"
        onPress={onUseLocation}
        loading={detecting}
        style={styles.gpsButton}
        textStyle={styles.gpsButtonText}
      />

      {notice ? (
        <View style={styles.noticeWrap}>
          <FormMessage tone={notice.tone} message={notice.message} />
          {notice.openSettings ? (
            <Button
              label="Open Settings"
              variant="text"
              onPress={() => Linking.openSettings().catch(() => undefined)}
            />
          ) : null}
        </View>
      ) : null}

      {/* Postal Code Input Section */}
      <View style={styles.inputSection}>
        <Input
          label="Or enter a Canadian postal code"
          value={postalCode}
          onChangeText={onPostalChange}
          onSubmitEditing={onPostalSubmit}
          placeholder="e.g. L3R 0G5"
          leftIcon="location-outline"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="postal-code"
          textContentType="postalCode"
          returnKeyType="search"
          maxLength={12} // room for pasted spaces; formatPostalCode keeps six characters
          error={postalError}
          helperText={resolving ? 'Looking up your area\u2026' : undefined}
          accessibilityLabel="Canadian postal code"
        />
      </View>

      {/* City Options List Card */}
      <CityListCard cities={cityRows} selectedId={selectedId} onSelectCity={setSelectedId} />

      {/* Hint Note with info icon */}
      <View style={styles.hintContainer}>
        <Feather name="info" size={15} color="#73857C" style={styles.hintIcon} />
        <Text style={styles.hintText}>
          Cities with stores on Swippe are listed here. More are on the way.
        </Text>
      </View>

      {/* Primary Action Button */}
      <View style={styles.actionSection}>
        <Button
          label={`Explore ${selectedCity.name.split(',')[0]}`}
          showArrow
          arrowPosition="left"
          variant="primary"
          style={styles.exploreButton}
          loading={saving}
          disabled={resolving || detecting}
          onPress={onExplorePress}
        />
      </View>

      {/* Privacy Footnote */}
      <Text style={styles.footnote}>
        Location helps us sort nearby deals. Your precise location is never shared with stores.
      </Text>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  titleSection: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  titleText: {
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 34,
    color: colors.primaryDark,
    letterSpacing: -0.4,
  },
  badgeContainer: {
    marginVertical: spacing.sm,
  },
  squircleBadge: {
    width: 82,
    height: 82,
    borderRadius: 28,
    backgroundColor: colors.accentLime,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  noticeWrap: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  descriptionText: {
    fontSize: 16,
    fontWeight: '500',
    lineHeight: 23,
    color: colors.primaryDark,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  gpsButton: {
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: '#D8DFD7',
    marginBottom: spacing.xs,
  },
  gpsButtonText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  inputSection: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  hintContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 4,
    marginBottom: spacing.lg,
    paddingHorizontal: 2,
  },
  hintIcon: {
    marginTop: 2,
    marginRight: 8,
  },
  hintText: {
    fontSize: 12,
    lineHeight: 17,
    color: '#73857C',
    flex: 1,
  },
  actionSection: {
    marginTop: spacing.xs,
  },
  exploreButton: {
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.primary,
  },
  footnote: {
    fontSize: 10.5,
    lineHeight: 15,
    color: '#697773',
    textAlign: 'center',
    marginTop: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
});
