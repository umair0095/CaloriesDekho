import { router } from 'expo-router';
import AboutApp from '../components/AboutApp';

export default function AboutRoute() {
  return (
    <AboutApp
      onBack={() => router.back()}
      onShowPrivacyPolicy={() => router.push('/privacy-policy')}
      onShowTermsOfService={() => router.push('/terms-of-service')}
    />
  );
}
