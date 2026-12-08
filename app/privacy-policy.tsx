import { router } from 'expo-router';
import PrivacyPolicy from '../components/PrivacyPolicy';

export default function PrivacyPolicyRoute() {
  return <PrivacyPolicy onBack={() => router.back()} />;
}
