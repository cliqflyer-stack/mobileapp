import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useInterFonts } from '../../hooks/useInterFonts';
import { colors, lists, spacing } from '../../theme';

/** The small print under a list. */
export const ListNotice: React.FC<{ children: string; icon?: 'info' | 'wifi-off' }> = ({ children, icon = 'info' }) => {
  const fonts = useInterFonts();
  return (
    <View style={styles.row}>
      <Feather name={icon} size={13} color={colors.textMutedDark} style={styles.icon} />
      <Text style={[styles.text, fonts.regular]}>{children}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  icon: {
    marginTop: 1,
  },
  text: {
    flex: 1,
    fontSize: lists.type.tiny,
    lineHeight: 16,
    color: colors.textMutedDark,
  },
});
