import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { AppNavigator } from './src/navigation/AppNavigator';
import { SelectedColorsProvider } from './src/hooks/useSelectedColors';

export default function App() {
  return (
    <NavigationContainer>
      <SelectedColorsProvider>
        <AppNavigator />
      </SelectedColorsProvider>
      <StatusBar style="auto" />
    </NavigationContainer>
  );
}
