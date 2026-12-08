import React from 'react';
import LegalDocumentView from './LegalDocumentView';
import { USER_AGREEMENT } from '../constants/legalContent';

interface UserAgreementProps {
  onBack?: () => void;
}

export default function UserAgreement({ onBack }: UserAgreementProps) {
  return <LegalDocumentView doc={USER_AGREEMENT} onBack={onBack} />;
}
