import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { createThemedStyles } from '../../theme';

/** Android draws blend modes from version 10; older phones show the content faded instead. */
const CAN_BLEND = Platform.OS !== 'android' || Number(Platform.Version) >= 29;

interface GrayscaleProps {
  active: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Takes the colour out of what is drawn inside it. A grey layer with the `saturation` blend mode is
 * used because React Native's own `filter: grayscale()` is off by default on iOS.
 */
export const Grayscale: React.FC<GrayscaleProps> = ({ active, style, children }) => {
                                                     const styles = useStyles();
                                                     return (
  <View style={[style, active && styles.isolated, active && !CAN_BLEND && styles.faded]}>
    {children}
    {active && CAN_BLEND ? <View pointerEvents="none" style={styles.grey} /> : null}
  </View>
);
                                                   };

const useStyles = createThemedStyles((colors) => ({
  // Only the content is blended, not what is behind it.
  isolated: { isolation: 'isolate', overflow: 'hidden' },
  grey: { ...StyleSheet.absoluteFill, backgroundColor: colors.neutralGrey, mixBlendMode: 'saturation' },
  faded: { opacity: 0.4 },
}));
