import React, { useMemo } from 'react';
import { SvgXml } from 'react-native-svg';
import { darkHexForLight, useTheme } from '../../theme';

type Props = React.ComponentProps<typeof SvgXml> & {
  /** Draw the markup's own colours, for an icon sitting on a fill that is the same in both themes. */
  keepColors?: boolean;
};

const HEX = /#[0-9A-Fa-f]{6}\b/g;

/**
 * SvgXml for the Figma SVG exports, whose colours are baked into the markup. In dark mode each
 * colour that is a light theme token is swapped for the same token's dark value. Keywords such as
 * `white` are left alone, because masks and clip paths use them to mean "visible".
 */
export const ThemedSvgXml: React.FC<Props> = ({ xml, keepColors = false, ...rest }) => {
  const { scheme } = useTheme();
  const themed = useMemo(
    () =>
      scheme === 'dark' && !keepColors && xml
        ? xml.replace(HEX, (hex) => darkHexForLight.get(hex.toUpperCase()) ?? hex)
        : xml,
    [xml, scheme, keepColors],
  );
  return <SvgXml xml={themed} {...rest} />;
};
