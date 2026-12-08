import { router } from 'expo-router';
import LegalDocumentView from '../components/LegalDocumentView';
import { MEDICAL_DISCLAIMER } from '../constants/legalContent';

export default function DisclaimerRoute() {
  return <LegalDocumentView doc={MEDICAL_DISCLAIMER} onBack={() => router.back()} />;
}
