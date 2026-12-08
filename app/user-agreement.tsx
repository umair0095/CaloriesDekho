import { router } from 'expo-router';
import UserAgreement from '../components/UserAgreement';

export default function UserAgreementRoute() {
  return <UserAgreement onBack={() => router.back()} />;
}
