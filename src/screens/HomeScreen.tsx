import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';
import { sessionService } from '../services/sessionService';
import { theme } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export function HomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: 24 + insets.top, paddingBottom: 24 + insets.bottom }]}>
      <View style={styles.brandMark} />
      <Text style={styles.title}>Aduro Colors</Text>
      <Text style={styles.subtitle}>Mobile Color Analysis</Text>

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          sessionService.reset();
          navigation.navigate('Camera', { target: 'A' });
        }}
        style={styles.startButton}
      >
        <Text style={styles.startButtonText}>Start Capture</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.bg,
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: 'rgba(255,255,255,0.05)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  title: { color: '#fff', fontSize: 34, fontWeight: '900', letterSpacing: 0.2, textAlign: 'center' },
  subtitle: { color: '#a9a9a9', marginTop: 2, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  startButton: {
    marginTop: 18,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    width: '100%',
    maxWidth: 420,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  startButtonText: { color: '#000', fontSize: 16, fontWeight: '900' },
});

