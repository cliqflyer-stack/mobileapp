import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Linking, ActivityIndicator } from 'react-native';
import { Icon } from '../components/ui/Icon';
import { SettingsScreen } from '../components/settings/SettingsScreen';
import { Button, CityData, CityListCard, FormMessage, Input } from '../components/ui';
import { useInterFonts } from '../hooks/useInterFonts';
import { createThemedStyles, radii, settings, spacing, useTheme } from '../theme';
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
  locationName,
  resolvePostalCode,
  saveCity,
} from '../services/location';
import { formatPostalCode, isValidPostalCode } from '../services/validation';

interface NeighborhoodScreenProps {
  onBack: () => void;
  backLabel: string;
  /** Called once the choice is saved. */
  onExplore: (city: City) => void;
}

type Notice = { tone: 'error' | 'info'; message: string; openSettings?: boolean } | null;

export const NeighborhoodScreen: React.FC<NeighborhoodScreenProps> = ({ onBack, backLabel, onExplore }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const { user, status: authStatus } = useAuth();
  const [cities, setCities] = useState<City[]>(FALLBACK_CITIES);
  const [selectedId, setSelectedId] = useState<string>(FALLBACK_CITIES[0].id);
  // The detected town, while the selection came from a lookup. Picking from the list clears it.
  const [placeName, setPlaceName] = useState<string | undefined>();
  const [saved, setSaved] = useState<City | null>(null);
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
    setPlaceName(city.placeName);
  }, []);

  const onSelectCity = (id: string) => {
    lookupId.current++; // a lookup still running must not replace this pick
    setResolving(false);
    setSelectedId(id);
    setPlaceName(undefined);
  };

  const applyResult = useCallback(
    (result: DetectResult, source: 'gps' | 'postal') => {
      if (result.status === 'ok') {
        choose(result.city);
        setNotice(null);
        setPostalError(undefined);
        return;
      }
      if (result.status === 'outside') {
        if (source === 'postal') setPostalError(result.message);
        else setNotice({ tone: 'info', message: result.message });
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
      const [list, savedCity] = await Promise.all([fetchCities(), loadSavedCity()]);
      if (!active) return;
      setCities(list);
      if (savedCity) {
        setSaved(savedCity);
        choose(savedCity);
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

  const selectedCity: City = { ...(cities.find((c) => c.id === selectedId) ?? cities[0]), placeName };

  const onUpdatePress = async () => {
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

  const areaName = locationName(selectedCity);
  const isSaved = saved?.id === selectedId && locationName(saved) === areaName;
  const selectedCard = isSaved ? 'Current shopping area' : 'New shopping area. Tap Update to save it.';

  return (
    <SettingsScreen
      title="Location"
      subtitle="Enter your postal code to find weekly flyers near you."
      onBack={onBack}
      backLabel={backLabel}
    >
      <View style={styles.card}>
        <View style={styles.area} accessible accessibilityLiveRegion="polite">
          <View style={styles.areaIcon}>
            {detecting || resolving ? (
              <ActivityIndicator color={colors.primaryDark} />
            ) : (
              <Icon name="map-pin" color={colors.primaryDark} />
            )}
          </View>
          <View style={styles.areaText}>
            <Text style={[styles.city, fonts.bold]}>{areaName}</Text>
            <Text style={[styles.small, fonts.regular]}>{selectedCard}</Text>
            {areaName !== selectedCity.name ? (
              <Text style={[styles.small, fonts.regular]}>Flyers come from {selectedCity.name}, the closest city with stores.</Text>
            ) : null}
          </View>
        </View>
        <Input
          label="Postal code"
          value={postalCode}
          onChangeText={onPostalChange}
          onSubmitEditing={onPostalSubmit}
          placeholder="e.g. L3R 0G5"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="postal-code"
          textContentType="postalCode"
          returnKeyType="search"
          maxLength={12} // room for pasted spaces; formatPostalCode keeps six characters
          error={postalError}
          helperText={resolving ? 'Looking up your area\u2026' : 'We only use it to find your city. It isn\u2019t saved.'}
          accessibilityLabel="Canadian postal code"
        />
      </View>

      <Button
        label="Use current location"
        variant="secondary"
        shape="card"
        iconName="locate-fixed"
        onPress={onUseLocation}
        loading={detecting}
        style={styles.gpsButton}
      />
      <Text style={[styles.small, fonts.regular]}>
        Your device may ask for location access. Your precise location is never shared with stores.
      </Text>

      {notice ? (
        <View style={styles.notice}>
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

      <Text style={[styles.heading, fonts.bold]} accessibilityRole="header">
        Or pick a city
      </Text>
      <CityListCard cities={cityRows} selectedId={selectedId} onSelectCity={onSelectCity} />

      <Button
        label="Update"
        shape="card"
        loading={saving}
        disabled={resolving || detecting}
        onPress={onUpdatePress}
        style={styles.updateButton}
      />
    </SettingsScreen>
  );
};

const useStyles = createThemedStyles((colors) => ({
  card: { backgroundColor: colors.surfaceWhite, borderRadius: radii.xl, padding: spacing.lg, gap: spacing.md },
  area: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  areaIcon: {
    width: settings.iconTile,
    height: settings.iconTile,
    borderRadius: radii.md,
    backgroundColor: colors.sageContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  areaText: { flex: 1, gap: 2 },
  city: { fontSize: settings.type.name, color: colors.primaryDark },
  small: { fontSize: settings.type.small, lineHeight: 17, color: colors.textMutedDark },
  gpsButton: { marginTop: spacing.lg, marginBottom: spacing.sm },
  notice: { marginTop: spacing.md },
  heading: { fontSize: settings.type.section, color: colors.primaryDark, marginTop: spacing.xl },
  updateButton: { marginTop: spacing.sm },
}));
