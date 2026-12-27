import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { ThemedSvgXml } from '../ui/ThemedSvgXml';
import { aiHome, useTheme } from '../../theme';
import { backgroundShapes } from './aiHomeSvgs';

const { frame, glow, shapes } = aiHome;

/** Gradient, glow and faint line art behind the AI Home screen (Figma 67:1435 / 509:10). */
export const AiHomeBackground: React.FC = () => {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const [size, setSize] = React.useState({ width: window.width, height: window.height });
  const scale = size.width / frame.width;

  return (
    <View
      style={styles.fill}
      pointerEvents="none"
      onLayout={(event) => setSize(event.nativeEvent.layout)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${frame.width} ${frame.height}`}
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient
            id="aiHomeSky"
            x1="0"
            y1="0"
            x2="0"
            y2={frame.height}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={colors.aiSkyTop} />
            <Stop offset="0.48" stopColor={colors.aiSkyUpper} />
            <Stop offset="0.7" stopColor={colors.aiSkyMiddle} />
            <Stop offset="0.87" stopColor={colors.aiSkyLower} />
            <Stop offset="1" stopColor={colors.aiSkyBottom} />
          </LinearGradient>
          <RadialGradient
            id="aiHomeGlow"
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform={`translate(${glow.cx} ${glow.cy}) scale(${glow.rx} ${glow.ry})`}
          >
            <Stop offset="0" stopColor={colors.aiGlowCenter} stopOpacity={glow.opacity} />
            <Stop offset="1" stopColor={colors.aiGlowEdge} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={frame.width} height={frame.height} fill="url(#aiHomeSky)" />
        <Rect width={frame.width} height={frame.height} fill="url(#aiHomeGlow)" />
      </Svg>

      {/* Placed and faded by the View: react-native-svg applies a style's opacity twice. */}
      <View
        style={{
          position: 'absolute',
          left: shapes.left * scale,
          top: (shapes.top / frame.height) * size.height,
          opacity: shapes.opacity,
        }}
      >
        <ThemedSvgXml xml={backgroundShapes} width={shapes.width * scale} height={shapes.height * scale} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
});
