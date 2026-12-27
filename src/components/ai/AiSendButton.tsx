import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { createThemedStyles, aiHome, radii } from '../../theme';

const { send, touchTarget } = aiHome;

interface AiSendButtonProps {
  onPress: () => void;
  /** Announced to screen readers; the button still takes the press. */
  disabled?: boolean;
}

/** Send button of the AI search boxes: the white diamond of the wordmark on a lime disc. */
export const AiSendButton: React.FC<AiSendButtonProps> = ({ onPress, disabled = false }) => {
                                                           const styles = useStyles();
                                                           return (
  <TouchableOpacity
    style={styles.target}
    activeOpacity={0.7}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel="Send"
    accessibilityState={{ disabled }}
  >
    <View style={styles.disc}>
      <View style={styles.diamond} />
    </View>
  </TouchableOpacity>
);
                                                         };

const useStyles = createThemedStyles((colors) => ({
  target: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disc: {
    width: send.size,
    height: send.size,
    borderRadius: radii.full,
    backgroundColor: colors.accentLime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diamond: {
    width: send.diamondSize,
    height: send.diamondSize,
    borderRadius: send.diamondRadius,
    backgroundColor: colors.surfaceWhite,
    transform: [{ rotate: '45deg' }],
  },
}));
