import React from 'react';
import { View, Text, ViewStyle } from 'react-native';
import { createThemedStyles, iconSizes, useTheme } from '../../theme';
import { IconBadge } from './Badge';
import type { IconName } from './Icon';

interface CalloutCardProps {
  iconName: IconName;
  title: string;
  subtitle: string;
  style?: ViewStyle;
}

export const CalloutCard: React.FC<CalloutCardProps> = ({
  iconName,
  title,
  subtitle,
  style,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.container, style]}>
      <IconBadge
        iconName={iconName}
        size={44}
        iconSize={iconSizes.standard}
        backgroundColor={colors.accentLime}
        iconColor={colors.textOnLime}
        shape="circle"
        style={styles.icon}
      />
      <View style={styles.content}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.sageContainer,
    borderRadius: 22,
    padding: 16,
    marginVertical: 12,
  },
  icon: {
    marginRight: 16,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryDark,
    lineHeight: 20,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSoft,
    lineHeight: 18,
  },
}));
