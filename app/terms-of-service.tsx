import { router } from 'expo-router';
import TermsOfService from '../components/TermsOfService';

export default function TermsOfServiceRoute() {
  return <TermsOfService onBack={() => router.back()} />;
}
