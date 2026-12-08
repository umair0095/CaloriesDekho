import { SafeAreaProvider } from 'react-native-safe-area-context';
import HomeScreenDesign from '../components/tabs/HomeScreenDesign';

/** Standalone preview route for the calorie-home design. Open at /home-design. */
export default function HomeDesignRoute() {
  return (
    <SafeAreaProvider>
      <HomeScreenDesign />
    </SafeAreaProvider>
  );
}
