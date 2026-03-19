import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';

interface Props {
  uri: string;
  imageWidth: number;
  imageHeight: number;
}

export function ImagePreview({ uri, imageWidth, imageHeight }: Props) {
  const { width: screenWidth } = useWindowDimensions();
  const horizontalPadding = 16;
  const contentWidth = Math.max(1, screenWidth - horizontalPadding * 2);
  const aspect = imageWidth > 0 ? imageHeight / imageWidth : 1;
  const contentHeight = Math.max(1, Math.round(contentWidth * aspect));

  return (
    <View style={styles.container}>
      <View style={[styles.imageFrame, { width: contentWidth, height: contentHeight }]}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, alignItems: 'center' },
  imageFrame: {
    backgroundColor: '#111',
    borderRadius: 12,
    overflow: 'hidden',
  },
});

