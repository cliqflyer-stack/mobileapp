import React, { useId } from 'react';
import { TouchableOpacity } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { createThemedStyles, aiHome, radii, useTheme } from '../../theme';

const { touchTarget, backChevron } = aiHome;
const centre = touchTarget / 2;
/** Chevron drawn around the centre of the circle. */
const chevron = `M${centre + backChevron.width / 2} ${centre - backChevron.height / 2}
  l${-backChevron.width} ${backChevron.height / 2}
  l${backChevron.width} ${backChevron.height / 2}`;

interface AiGlassBackButtonProps {
  onPress: () => void;
  accessibilityLabel: string;
}

/**
 * Round frosted-glass back button of the AI screens: a see-through sage disc with light on its upper
 * half, a bright rim and a soft shadow. Drawn with SVG so it looks the same on every platform.
 */
export const AiGlassBackButton: React.FC<AiGlassBackButtonProps> = ({ onPress, accessibilityLabel }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const sheenId = `aiGlass${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <TouchableOpacity
      style={styles.button}
      activeOpacity={0.7}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Svg width={touchTarget} height={touchTarget}>
        <Defs>
          <LinearGradient id={sheenId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.aiGlassShine} />
            <Stop offset="0.6" stopColor={colors.aiGlassShine} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Circle cx={centre} cy={centre} r={centre} fill={colors.aiGlassFill} />
        <Circle cx={centre} cy={centre} r={centre} fill={`url(#${sheenId})`} />
        <Circle cx={centre} cy={centre} r={centre - 0.5} fill="none" stroke={colors.aiGlassRim} strokeWidth={1} />
        <Path
          d={chevron}
          fill="none"
          stroke={colors.aiInk}
          strokeWidth={backChevron.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </TouchableOpacity>
  );
};

const useStyles = createThemedStyles((colors) => ({
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radii.full,
    boxShadow: `0px 4px 12px ${colors.aiGlassShadow}`,
  },
}));
