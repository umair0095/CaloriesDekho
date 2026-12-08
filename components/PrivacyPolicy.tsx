import React from 'react';
import LegalDocumentView from './LegalDocumentView';
import { PRIVACY_POLICY } from '../constants/legalContent';

interface PrivacyPolicyProps {
  onBack?: () => void;
}

export default function PrivacyPolicy({ onBack }: PrivacyPolicyProps) {
  return <LegalDocumentView doc={PRIVACY_POLICY} onBack={onBack} />;
}
