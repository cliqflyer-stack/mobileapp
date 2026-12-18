import React from 'react';
import { ImageSourcePropType } from 'react-native';
import { Image, ImageProps, ImageSource } from 'expo-image';

export interface CachedImageProps extends Omit<ImageProps, 'source'> {
  source: ImageSourcePropType;
}

/**
 * Thin wrapper over expo-image: memory + disk caching, a short fade-in once the
 * image decodes, and the same `source` shape the rest of the app already passes
 * (require() asset, `{ uri }`).
 */
export const CachedImage: React.FC<CachedImageProps> = ({ source, ...rest }) => {
  const resolved = (Array.isArray(source) ? source[0] : source) as number | ImageSource;
  return <Image cachePolicy="memory-disk" transition={200} {...rest} source={resolved} />;
};
