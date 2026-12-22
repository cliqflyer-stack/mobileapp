import React from 'react';
import { Text, View } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, radii, settings, spacing } from '../../theme';

/** A heading with a white card of rows under it. Rows that are false or null are left out. */
export const SettingsGroup: React.FC<{ title?: string; children: React.ReactNode }> = ({ title, children }) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  const rows = React.Children.toArray(children);
  return (
    <View style={styles.group}>
      {title ? (
        <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <View style={styles.card}>
        {rows.map((row, index) => (
          <View key={index} style={index > 0 && styles.divided}>
            {row}
          </View>
        ))}
      </View>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  group: { marginTop: spacing.xl, gap: spacing.md },
  title: { fontSize: settings.type.section, color: colors.primaryDark },
  card: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
}));
