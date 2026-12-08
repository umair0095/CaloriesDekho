import React from 'react';
import LegalDocumentView from './LegalDocumentView';
import { TERMS_OF_SERVICE } from '../constants/legalContent';

interface TermsOfServiceProps {
  onBack?: () => void;
}

export default function TermsOfService({ onBack }: TermsOfServiceProps) {
  return <LegalDocumentView doc={TERMS_OF_SERVICE} onBack={onBack} />;
}
