import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HomeScreen } from '../screens/HomeScreen';
import { ColorListScreen } from '../screens/ColorListScreen';
import { CameraScreen } from '../screens/CameraScreen';
import { ColorPickerScreen } from '../screens/ColorPickerScreen';
import { DominantColorScreen } from '../screens/DominantColorScreen';
import { ResultScreen } from '../screens/ResultScreen';
import { SavePhotoCaptureScreen } from '../screens/SavePhotoCaptureScreen';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Home"
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
    >
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="ColorList" component={ColorListScreen} />
      <Stack.Screen name="Camera" component={CameraScreen} />
      <Stack.Screen name="DominantColor" component={DominantColorScreen} />
      <Stack.Screen name="ColorPicker" component={ColorPickerScreen} />
      <Stack.Screen name="Result" component={ResultScreen} />
      <Stack.Screen name="SavePhotoCapture" component={SavePhotoCaptureScreen} />
    </Stack.Navigator>
  );
}
