import { router } from 'expo-router';
import HallOfCreators from '../components/HallOfCreators';

export default function HallOfCreatorsRoute() {
  return <HallOfCreators onBack={() => router.back()} />;
}
