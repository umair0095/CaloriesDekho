/**
 * CaloriesDekho — Legal Content
 *
 * Single source of truth for all in-app legal documents:
 *   • Terms of Service
 *   • Privacy Policy
 *   • User Agreement & End-User Licence Agreement (EULA)
 *
 * Compliance references (May 2026):
 *   – GDPR (EU) 2016/679, Art. 6 & 9 (health as special-category data)
 *   – UK GDPR / Data Protection Act 2018
 *   – CCPA / CPRA 2020 (California)
 *   – COPPA 1998 (children under 13)
 *   – Pakistan PECA 2016; Personal Data Protection Bill 2023 (draft)
 *   – Apple App Store Review Guidelines (updated April 2026)
 *   – Google Play Developer Distribution Agreement
 *   – FTC Act § 5 (unfair or deceptive practices)
 *
 * To update legal text, edit this file only — all three in-app screens
 * pull content from here.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Shared constants
// ─────────────────────────────────────────────────────────────────────────────

export const LEGAL_APP_NAME       = 'CaloriesDekho';
export const LEGAL_LAST_UPDATED   = 'July 2026';
export const LEGAL_EFFECTIVE_DATE = '12 July 2026';
export const LEGAL_VERSION        = '1.2';
export const LEGAL_EMAIL          = 'caloriesdekho@gmail.com';
export const LEGAL_WHATSAPP       = '03XXXXXXXXX';
export const LEGAL_JURISDICTION   = 'Pakistan';
export const LEGAL_COURT_CITY     = 'Karachi, Pakistan';
/** Shown at signup — explicit health-data consent (GDPR Art. 9). */
export const LEGAL_HEALTH_CONSENT_LINE =
  'I understand CaloriesDekho processes health-related data I enter (meals, weight, goals) to provide tracking features, as described in the Privacy Policy.';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type ColorToken =
  | 'primary' | 'info' | 'success' | 'warning' | 'error'
  | 'accent'  | 'chart5' | 'textLight' | 'heart'  | 'textSecondary';

export type LegalBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'bullet';    text: string }
  | { type: 'subheading'; text: string }
  | { type: 'callout';   icon: string; text: string; variant: 'info' | 'success' | 'warning' | 'error' | 'muted' }
  | { type: 'contact' };

export interface LegalSection {
  num: string;
  title: string;
  icon: string;
  colorToken: ColorToken;
  blocks: LegalBlock[];
}

export interface LegalDocument {
  id: string;
  title: string;
  navTitle: string;
  headerIcon: string;
  intro: string;
  pills: { icon: string; text: string }[];
  sections: LegalSection[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Terms of Service
// ─────────────────────────────────────────────────────────────────────────────

export const TERMS_OF_SERVICE: LegalDocument = {
  id: 'tos',
  title: 'Terms of Service',
  navTitle: 'Terms of Service',
  headerIcon: 'document-text-outline',
  intro:
    `By downloading, installing, accessing, or using ${LEGAL_APP_NAME} ("the App"), ` +
    `you agree to be bound by these Terms of Service ("Terms"). ` +
    `If you do not agree with any part of these Terms, you must not use the App.`,
  pills: [
    { icon: 'checkmark-circle', text: 'PK law governed' },
    { icon: 'checkmark-circle', text: 'GDPR-aware' },
    { icon: 'checkmark-circle', text: 'Fair use' },
  ],
  sections: [

    {
      num: '1', title: 'Acceptance of Terms',
      icon: 'checkmark-circle-outline', colorToken: 'success',
      blocks: [
        { type: 'paragraph', text:
          `These Terms constitute a legally binding agreement between you ("User", "you") and ` +
          `${LEGAL_APP_NAME} ("we", "us", "our"). By using the App you confirm that you have ` +
          `read, understood, and accept these Terms and our Privacy Policy. ` +
          `Your continued use after any update to these Terms constitutes acceptance of the revised Terms.`,
        },
      ],
    },

    {
      num: '2', title: 'Eligibility',
      icon: 'person-outline', colorToken: 'info',
      blocks: [
        { type: 'paragraph', text: 'To use CaloriesDekho you must:' },
        { type: 'bullet', text: 'Be at least 13 years of age (or the minimum age in your country if higher).' },
        { type: 'bullet', text: 'Be at least 16 years of age if you are a resident of the European Union or United Kingdom, or have verifiable parental/guardian consent.' },
        { type: 'bullet', text: 'Have the legal capacity to enter into a binding contract.' },
        { type: 'bullet', text: 'Not be prohibited from using the App under applicable law.' },
        { type: 'callout', icon: 'warning-outline', variant: 'warning',
          text: 'If you are under 18, please review these Terms with a parent or guardian before using the App.',
        },
      ],
    },

    {
      num: '3', title: 'Description of Service',
      icon: 'nutrition-outline', colorToken: 'primary',
      blocks: [
        { type: 'paragraph', text:
          `${LEGAL_APP_NAME} is a nutrition and calorie tracking mobile application that helps ` +
          `users log food intake, track macronutrients, monitor body weight, and build healthier habits. ` +
          `Features include:`,
        },
        { type: 'bullet', text: 'Food logging with a Pakistani-focused food database and recipe macros' },
        { type: 'bullet', text: 'Text-based quick logging with automated food matching (database search, not third-party AI vision)' },
        { type: 'bullet', text: 'Macro and calorie breakdowns, daily goals, and progress charts' },
        { type: 'bullet', text: 'Weight tracking and trend analysis' },
        { type: 'bullet', text: 'Daily logs for sleep, workouts, and steps, with optional ratings and descriptor tags' },
        { type: 'bullet', text: 'Logging streaks and weekly progress summaries' },
        { type: 'bullet', text: 'Community tips, myth busters, and featured content' },
        { type: 'paragraph', text:
          `The App is available on iOS (Apple App Store) and Android (Google Play Store). ` +
          `Features and availability may change over time. We reserve the right to modify, ` +
          `suspend, or discontinue any part of the App at any time with or without notice.`,
        },
      ],
    },

    {
      num: '4', title: 'Health & Medical Disclaimer',
      icon: 'medkit-outline', colorToken: 'error',
      blocks: [
        { type: 'callout', icon: 'warning-outline', variant: 'error',
          text:
            'CaloriesDekho is NOT a medical device and does NOT provide medical advice, ' +
            'diagnosis, or treatment. Always consult a qualified healthcare professional ' +
            'before making changes to your diet, exercise routine, or health plan.',
        },
        { type: 'paragraph', text: 'Specifically:' },
        { type: 'bullet', text: 'Nutritional data and calorie estimates are approximate and for informational purposes only.' },
        { type: 'bullet', text: 'Automated food-match suggestions may be inaccurate; always verify portion sizes and entries.' },
        { type: 'bullet', text: 'The App is not a substitute for professional dietetic, medical, or psychiatric care.' },
        { type: 'bullet', text: 'If you have or suspect an eating disorder, please seek professional help before using any calorie-tracking application.' },
        { type: 'bullet', text: 'Calorie and macro data in the database are sourced from publicly available databases and may contain errors.' },
        { type: 'paragraph', text:
          `We disclaim all liability for health outcomes, injuries, or losses arising from ` +
          `reliance on information provided by the App.`,
        },
      ],
    },

    {
      num: '5', title: 'User Account & Security',
      icon: 'shield-outline', colorToken: 'primary',
      blocks: [
        { type: 'paragraph', text: 'When you create an account, you agree to:' },
        { type: 'bullet', text: 'Provide accurate, current, and complete registration information.' },
        { type: 'bullet', text: 'Maintain the security of your password and not share it with anyone.' },
        { type: 'bullet', text: 'Notify us immediately of any unauthorised access to your account.' },
        { type: 'bullet', text: 'Accept responsibility for all activity that occurs under your account.' },
        { type: 'paragraph', text:
          `We reserve the right to suspend or terminate accounts that show signs of ` +
          `unauthorised use, abuse, or that violate these Terms.`,
        },
      ],
    },

    {
      num: '6', title: 'Permitted Use & Prohibited Conduct',
      icon: 'ban-outline', colorToken: 'error',
      blocks: [
        { type: 'paragraph', text: 'You agree to use the App only for lawful purposes and not to:' },
        { type: 'bullet', text: 'Attempt to reverse engineer, decompile, or disassemble any part of the App.' },
        { type: 'bullet', text: 'Access or scrape data using automated tools, bots, or scripts.' },
        { type: 'bullet', text: 'Attempt to access, tamper with, or disrupt the App\'s infrastructure.' },
        { type: 'bullet', text: 'Use the App to transmit harmful, defamatory, or illegal content.' },
        { type: 'bullet', text: 'Attempt to access another user\'s account or personal data.' },
        { type: 'bullet', text: 'Resell, sublicense, or commercialise any part of the App without written consent.' },
        { type: 'bullet', text: 'Upload content that infringes third-party intellectual property rights.' },
        { type: 'callout', icon: 'information-circle-outline', variant: 'info',
          text: 'Violations may result in immediate account suspension and, where applicable, legal action.',
        },
      ],
    },

    {
      num: '7', title: 'Automated Features & Food Matching',
      icon: 'sparkles-outline', colorToken: 'accent',
      blocks: [
        { type: 'paragraph', text:
          `The App uses automated search and matching against our food databases to suggest items ` +
          `when you type meal descriptions or search by name. This is not a medical device and ` +
          `does not send your data to third-party generative AI providers for image recognition.`,
        },
        { type: 'bullet', text: 'Suggestions are approximations — always confirm the food and portion before saving.' },
        { type: 'bullet', text: 'We may add new automated features in future versions; material changes will be reflected in this Policy and the Privacy Policy.' },
        { type: 'bullet', text: 'We do not make solely automated decisions with legal or similarly significant effects on you.' },
      ],
    },

    {
      num: '8', title: 'Payments',
      icon: 'card-outline', colorToken: 'accent',
      blocks: [
        { type: 'paragraph', text: 'CaloriesDekho is currently provided free of charge. There are no subscriptions, in-app purchases, or paid features, and we do not collect any payment or billing information.' },
        { type: 'bullet', text: 'If we introduce paid features in the future, we will update these Terms and clearly disclose pricing before any charge.' },
      ],
    },

    {
      num: '9', title: 'User-Generated Content',
      icon: 'create-outline', colorToken: 'warning',
      blocks: [
        { type: 'paragraph', text:
          `You retain full ownership of all content you create in the App ` +
          `(food logs, diary entries, custom foods, notes, feedback).`,
        },
        { type: 'paragraph', text:
          `By submitting content, you grant ${LEGAL_APP_NAME} a limited, non-exclusive, ` +
          `royalty-free, worldwide licence to store, process, and display that content ` +
          `solely to provide and improve the App's functionality.`,
        },
        { type: 'bullet', text: 'We will never use your personal logs for advertising.' },
        { type: 'bullet', text: 'We will never sell your content to third parties.' },
        { type: 'bullet', text: 'Anonymised, aggregated nutritional data may be used to improve the food database.' },
      ],
    },

    {
      num: '10', title: 'Intellectual Property',
      icon: 'ribbon-outline', colorToken: 'chart5',
      blocks: [
        { type: 'paragraph', text:
          `All content, software, branding, logos, graphics, databases, and compilation ` +
          `of data within the App are the exclusive intellectual property of ${LEGAL_APP_NAME} ` +
          `or our licensors and are protected by applicable copyright, trademark, and other laws.`,
        },
        { type: 'bullet', text: 'You are granted a limited, non-exclusive, non-transferable licence to use the App for personal, non-commercial purposes.' },
        { type: 'bullet', text: 'You may not copy, modify, distribute, sell, or sublicense any part of the App.' },
        { type: 'bullet', text: 'Unauthorised use of the CaloriesDekho name, logo, or brand is strictly prohibited.' },
        { type: 'subheading', text: 'Our food database' },
        { type: 'paragraph', text:
          `Our food database — including every dish entry and its calorie and macro values — is our ` +
          `proprietary property, licensed to you only for your own personal tracking inside the App. ` +
          `Without our prior written permission you may not copy, scrape, extract, export, harvest, ` +
          `redistribute, republish, sell, license, or otherwise reuse any part of it, whether for ` +
          `commercial use or for any other personal, local, or third-party use outside the App.`,
        },
        { type: 'bullet', text: 'No automated scraping, bulk downloading, or reverse-engineering of the database or any dish’s macros.' },
        { type: 'bullet', text: 'No reusing our calorie or macro data to build, train, or populate another product, app, dataset, or service.' },
        { type: 'bullet', text: 'Unauthorised use of our database breaches these Terms and may infringe our intellectual property rights.' },
      ],
    },

    {
      num: '11', title: 'Third-Party Services',
      icon: 'link-outline', colorToken: 'info',
      blocks: [
        { type: 'paragraph', text: 'The App integrates with or relies on the following third-party services:' },
        { type: 'bullet', text: 'Supabase — cloud database, authentication, and secure backend functions (data processor).' },
        { type: 'bullet', text: 'Apple App Store / Google Play — app distribution.' },
        { type: 'bullet', text: 'Apple / Google Sign-In — optional OAuth login (subject to Apple/Google privacy policies).' },
        { type: 'bullet', text: 'Expo — mobile app build toolchain (no access to your health logs).' },
        { type: 'bullet', text: 'Sentry — optional crash and error reporting when enabled (see Privacy Policy §13).' },
        { type: 'bullet', text: 'Google Firebase Analytics — optional product analytics when enabled (see Privacy Policy §13).' },
        { type: 'bullet', text: 'Expo Push — delivery of admin and system notifications when you grant permission.' },
        { type: 'paragraph', text:
          `Use of these services is subject to their own terms and privacy policies. ` +
          `We are not responsible for the practices of third-party service providers.`,
        },
      ],
    },

    {
      num: '12', title: 'Disclaimers of Warranties',
      icon: 'alert-circle-outline', colorToken: 'textLight',
      blocks: [
        { type: 'callout', icon: 'information-circle-outline', variant: 'muted',
          text:
            'THE APP IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, ' +
            'EXPRESS OR IMPLIED, INCLUDING FITNESS FOR A PARTICULAR PURPOSE, ' +
            'ACCURACY OF NUTRITIONAL DATA, OR UNINTERRUPTED AVAILABILITY.',
        },
        { type: 'bullet', text: 'We do not warrant that the App will be error-free or free from viruses.' },
        { type: 'bullet', text: 'We do not warrant that AI-generated nutritional estimates will be accurate.' },
        { type: 'bullet', text: 'We do not guarantee continuous or uninterrupted access to the App or its features.' },
      ],
    },

    {
      num: '13', title: 'Limitation of Liability',
      icon: 'shield-half-outline', colorToken: 'textSecondary',
      blocks: [
        { type: 'paragraph', text:
          `To the maximum extent permitted by applicable law, ${LEGAL_APP_NAME} and its ` +
          `owner, developers, and affiliates shall not be liable for:`,
        },
        { type: 'bullet', text: 'Any indirect, incidental, special, or consequential damages.' },
        { type: 'bullet', text: 'Loss of data, profits, or goodwill arising from use of the App.' },
        { type: 'bullet', text: 'Health outcomes or physical harm resulting from reliance on the App.' },
        { type: 'bullet', text: 'Interruptions to the service or data loss due to technical failures.' },
        { type: 'paragraph', text:
          `Our total aggregate liability to you for any claim shall not exceed the amount ` +
          `you paid us in the 12 months preceding the claim, or PKR 1,000 (whichever is greater). ` +
          `Some jurisdictions do not allow limitation of liability for personal injury or ` +
          `certain consumer protection claims; local laws may give you additional rights.`,
        },
      ],
    },

    {
      num: '14', title: 'Indemnification',
      icon: 'hand-left-outline', colorToken: 'warning',
      blocks: [
        { type: 'paragraph', text:
          `You agree to indemnify and hold harmless ${LEGAL_APP_NAME}, its owner, and ` +
          `agents from any claims, damages, losses, or expenses (including reasonable legal fees) ` +
          `arising from your use of the App, your breach of these Terms, or your violation ` +
          `of any applicable law or third-party rights.`,
        },
      ],
    },

    {
      num: '15', title: 'Termination',
      icon: 'close-circle-outline', colorToken: 'error',
      blocks: [
        { type: 'paragraph', text: 'We may suspend or terminate your account at any time if you:' },
        { type: 'bullet', text: 'Violate these Terms or our Privacy Policy.' },
        { type: 'bullet', text: 'Engage in conduct that is harmful to other users, us, or third parties.' },
        { type: 'bullet', text: 'Provide false or misleading registration information.' },
        { type: 'paragraph', text:
          `You may delete your account at any time from within the App settings. ` +
          `Upon termination, your licence to use the App ceases immediately. ` +
          `Sections 4, 12, 13, 14, and 16 survive termination.`,
        },
      ],
    },

    {
      num: '16', title: 'Governing Law & Dispute Resolution',
      icon: 'business-outline', colorToken: 'primary',
      blocks: [
        { type: 'paragraph', text:
          `These Terms shall be governed by and interpreted in accordance with the laws of ` +
          `${LEGAL_JURISDICTION}, without regard to its conflict of law principles. ` +
          `Any dispute arising from or related to these Terms shall be submitted to the ` +
          `exclusive jurisdiction of the courts of ${LEGAL_COURT_CITY}.`,
        },
        { type: 'paragraph', text:
          `If you are a consumer resident in the EU or UK, you may also be entitled to ` +
          `bring proceedings in the courts of your country of residence under applicable ` +
          `consumer protection law. If you are a California resident, you may also have ` +
          `rights under California consumer protection statutes.`,
        },
      ],
    },

    {
      num: '17', title: 'Changes to These Terms',
      icon: 'refresh-outline', colorToken: 'accent',
      blocks: [
        { type: 'paragraph', text:
          `We may modify these Terms at any time. For material changes, we will notify ` +
          `you via in-app notification or email at least 14 days before the change takes effect. ` +
          `Continued use of the App after that date constitutes acceptance of the updated Terms. ` +
          `If you do not agree, you must stop using the App and delete your account.`,
        },
      ],
    },

    {
      num: '18', title: 'Contact Us',
      icon: 'mail-outline', colorToken: 'success',
      blocks: [
        { type: 'paragraph', text: 'For support, legal queries, or account issues:' },
        { type: 'contact' },
      ],
    },

  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Privacy Policy
// ─────────────────────────────────────────────────────────────────────────────

export const PRIVACY_POLICY: LegalDocument = {
  id: 'privacy',
  title: 'Privacy Policy',
  navTitle: 'Privacy Policy',
  headerIcon: 'lock-closed-outline',
  intro:
    `${LEGAL_APP_NAME} ("we", "our", "us") is committed to protecting your privacy. ` +
    `This policy explains what personal data we collect, why we collect it, how we use ` +
    `and protect it, and the choices and rights available to you.`,
  pills: [
    { icon: 'checkmark-circle', text: 'No ads' },
    { icon: 'checkmark-circle', text: 'Data not sold' },
    { icon: 'checkmark-circle', text: 'Your control' },
    { icon: 'checkmark-circle', text: 'GDPR-aware' },
  ],
  sections: [

    {
      num: '1', title: 'Data Controller',
      icon: 'person-circle-outline', colorToken: 'primary',
      blocks: [
        { type: 'paragraph', text:
          `${LEGAL_APP_NAME} (sole proprietorship, ${LEGAL_JURISDICTION}) is the data controller ` +
          `responsible for personal data collected through this App. ` +
          `Contact: ${LEGAL_EMAIL}`,
        },
        { type: 'callout', icon: 'information-circle-outline', variant: 'info',
          text:
            'If you are based in the EU/UK and believe a Data Protection Officer (DPO) is required, ' +
            'please contact us. We will respond to all privacy inquiries within 30 days.',
        },
      ],
    },

    {
      num: '2', title: 'Information We Collect',
      icon: 'folder-open-outline', colorToken: 'info',
      blocks: [
        { type: 'subheading', text: 'Account & Profile Data' },
        { type: 'bullet', text: 'Name or display name' },
        { type: 'bullet', text: 'Email address' },
        { type: 'bullet', text: 'Phone number (optional, if provided)' },
        { type: 'bullet', text: 'Age and sex (from onboarding / health profile)' },
        { type: 'bullet', text: 'Account identifier (user ID) and authentication metadata' },
        { type: 'bullet', text: 'Sign-in method (email, Apple, or Google)' },
        { type: 'bullet', text: 'App preferences (units, colour theme, notification settings, steps auto-sync, content seen flags)' },

        { type: 'subheading', text: 'Health & Nutrition Data (Sensitive)' },
        { type: 'paragraph', text:
          'You provide this data when using tracking features. We treat it as sensitive personal data under GDPR Article 9.',
        },
        { type: 'bullet', text: 'Food logs, meal diary entries, and favourites' },
        { type: 'bullet', text: 'Calorie and macronutrient totals and daily targets' },
        { type: 'bullet', text: 'Body weight entries, height, activity level, and goal type (lose / maintain / gain)' },
        { type: 'bullet', text: 'Sleep entries: time asleep and your 1–10 sleep quality rating' },
        { type: 'bullet', text: 'Workout entries: activity type, duration, your 1–10 effort rating, and the muscle groups you select for a gym session' },
        { type: 'bullet', text: 'Daily step counts (entered by you, or synced from your device\'s health service only if you turn Steps auto-sync on)' },
        { type: 'bullet', text: 'Optional descriptor tags you attach to weight, sleep, and workout entries (e.g. "bloated", "refreshed", "sore")' },
        { type: 'bullet', text: 'Calculated metrics (e.g. BMI, BMR, TDEE, estimated goal dates)' },
        { type: 'bullet', text: 'Custom foods and notes you create' },

        { type: 'subheading', text: 'Promo, Support & Community' },
        { type: 'bullet', text: 'Creator / referral discount codes you enter and redemption timestamps (for affiliate reporting — we do not sell this list to third parties)' },
        { type: 'bullet', text: 'In-app feedback or support messages you send' },
        { type: 'bullet', text: 'Which community tips, myths, or featured items you have viewed (stored locally and on your profile where synced)' },

        { type: 'subheading', text: 'Technical & Diagnostics Data' },
        { type: 'bullet', text: 'Device platform, app version, and error reference codes when something fails' },
        { type: 'bullet', text: 'Product event names (e.g. sign-up, sign-in) — may be linked to your account when signed in' },
        { type: 'bullet', text: 'Push notification tokens (only if you enable notifications)' },
        { type: 'bullet', text: 'Locally cached daily logs on your device until synced to our servers' },

        { type: 'subheading', text: 'Payment Data' },
        { type: 'paragraph', text:
          'CaloriesDekho is currently free and offers no subscriptions or in-app purchases, so we do not collect or process any payment, billing, or transaction information.',
        },
      ],
    },

    {
      num: '3', title: 'Health Data — Sensitive Information',
      icon: 'heart-outline', colorToken: 'heart',
      blocks: [
        { type: 'callout', icon: 'shield-checkmark-outline', variant: 'success',
          text:
            'Health and nutritional data constitute "sensitive personal data" under GDPR (Article 9) ' +
            'and are treated as such for all users regardless of location. ' +
            'This data is processed only on the basis of your explicit consent and solely ' +
            'to provide the App\'s core tracking functionality.',
        },
        { type: 'bullet', text: 'Health data is never used for advertising or marketing profiling.' },
        { type: 'bullet', text: 'Health data is never sold, rented, or shared with third parties for commercial gain.' },
        { type: 'bullet', text: 'You may withdraw consent and delete all health data at any time from App settings.' },
        { type: 'bullet', text: 'Anonymised and aggregated nutritional data (not linked to you) may be used to improve the food database.' },
      ],
    },

    {
      num: '4', title: 'Automated Food Matching',
      icon: 'sparkles-outline', colorToken: 'accent',
      blocks: [
        { type: 'paragraph', text:
          `When you search foods or use quick text logging, the App matches your input against ` +
          `our Supabase-hosted food databases using automated search (including fuzzy matching). ` +
          `We do not currently send meal photos to third-party generative AI providers.`,
        },
        { type: 'bullet', text: 'Matching happens on our infrastructure; your typed descriptions are processed to return food suggestions.' },
        { type: 'bullet', text: 'You can always pick items manually from search results or create custom foods.' },
        { type: 'bullet', text: 'If we introduce third-party AI services in a future version, we will update this Policy and request any additional consent required by law.' },
        { type: 'callout', icon: 'information-circle-outline', variant: 'info',
          text: 'Nutritional values remain estimates. Verify portions and entries that affect your health decisions.',
        },
      ],
    },

    {
      num: '5', title: 'How We Use Your Data',
      icon: 'analytics-outline', colorToken: 'accent',
      blocks: [
        { type: 'paragraph', text: 'We use collected data to:' },
        { type: 'bullet', text: 'Create and manage your account and profile.' },
        { type: 'bullet', text: 'Provide calorie, macro, and weight tracking features.' },
        { type: 'bullet', text: 'Personalise nutrition goals, insights, and recommendations.' },
        { type: 'bullet', text: 'Send push notifications (only if you grant permission).' },
        { type: 'bullet', text: 'Diagnose crashes, improve stability, and understand feature usage via our own telemetry tables.' },
        { type: 'bullet', text: 'Operate affiliate reporting for creator codes (aggregate usage counts).' },
        { type: 'bullet', text: 'Respond to your support requests and feedback.' },
        { type: 'bullet', text: 'Comply with legal obligations and enforce our Terms.' },
        { type: 'callout', icon: 'shield-checkmark-outline', variant: 'success',
          text: 'We do not use your data for targeted advertising. We do not sell or rent your personal information to any third party.',
        },
      ],
    },

    {
      num: '6', title: 'Legal Bases for Processing',
      icon: 'scale-outline', colorToken: 'primary',
      blocks: [
        { type: 'paragraph', text:
          `Under GDPR and similar frameworks, we rely on the following legal bases:`,
        },
        { type: 'bullet', text: 'Contract — processing necessary to provide the App\'s features you requested.' },
        { type: 'bullet', text: 'Explicit Consent — processing of health/sensitive data (Art. 9 GDPR); push notifications; any optional processing you opt into at sign-up.' },
        { type: 'bullet', text: 'Legitimate Interests — anonymised analytics, security monitoring, and improving the food database, where your interests and rights do not override ours.' },
        { type: 'bullet', text: 'Legal Obligation — retaining data required by applicable financial or regulatory law.' },
        { type: 'paragraph', text:
          'You may withdraw any consent-based processing at any time without affecting the lawfulness of prior processing.',
        },
      ],
    },

    {
      num: '7', title: 'Sharing & Disclosure',
      icon: 'share-outline', colorToken: 'warning',
      blocks: [
        { type: 'paragraph', text: 'We only share your data with trusted processors in limited circumstances:' },
        { type: 'bullet', text: 'Supabase Inc. — cloud database, authentication, edge functions (e.g. receipt validation, account deletion), and telemetry tables we operate.' },
        { type: 'bullet', text: 'Apple Inc. / Google LLC — app distribution and optional Sign-In (if you choose it).' },
        { type: 'bullet', text: 'Expo — app build toolchain; does not receive your food logs or health metrics.' },
        { type: 'bullet', text: 'Sentry (Functional Software Inc.) — crash and error diagnostics when configured.' },
        { type: 'bullet', text: 'Google Firebase Analytics — aggregated product usage when configured.' },
        { type: 'bullet', text: 'We do not use ad networks or sell your data.' },
        { type: 'paragraph', text: 'We may also disclose data if required by law, court order, or to protect our legal rights.' },
        { type: 'paragraph', text:
          'In the event of a business acquisition or merger, your data may be transferred to the new entity, subject to the same privacy obligations.',
        },
        { type: 'callout', icon: 'shield-checkmark-outline', variant: 'success',
          text: 'We never share your health data, food logs, or personal profile with advertisers, data brokers, or marketing firms.',
        },
      ],
    },

    {
      num: '8', title: 'Data Storage & Security',
      icon: 'lock-closed-outline', colorToken: 'primary',
      blocks: [
        { type: 'bullet', text: 'Data is stored on Supabase infrastructure with industry-standard AES-256 encryption at rest.' },
        { type: 'bullet', text: 'All data in transit is encrypted via TLS 1.2+.' },
        { type: 'bullet', text: 'Passwords and authentication tokens are hashed and salted (never stored in plain text).' },
        { type: 'bullet', text: 'Access to production databases is restricted to authorised systems with access logging.' },
        { type: 'bullet', text: 'On-device data (daily logs, food entries) is stored in encrypted device storage (AsyncStorage).' },
        { type: 'callout', icon: 'information-circle-outline', variant: 'muted',
          text:
            'No digital system can guarantee 100% security. In the unlikely event of a data breach affecting your rights, ' +
            'we will notify you as required by applicable law (within 72 hours for GDPR-covered users).',
        },
      ],
    },

    {
      num: '9', title: 'Data Retention',
      icon: 'time-outline', colorToken: 'textLight',
      blocks: [
        { type: 'paragraph', text: 'We retain your data for as long as:' },
        { type: 'bullet', text: 'Your account is active and you use the App.' },
        { type: 'bullet', text: 'Required by applicable law.' },
        { type: 'paragraph', text:
          `Upon account deletion, your personal data (profile, logs, weight entries, food diary) ` +
          `is permanently deleted within 30 days. Anonymised, aggregated records may be retained ` +
          `indefinitely for statistical purposes only.`,
        },
      ],
    },

    {
      num: '10', title: 'Your Privacy Rights',
      icon: 'person-circle-outline', colorToken: 'chart5',
      blocks: [
        { type: 'paragraph', text: 'Depending on your location, you have the following rights:' },
        { type: 'subheading', text: 'All Users' },
        { type: 'bullet', text: 'Access — request a copy of the personal data we hold about you.' },
        { type: 'bullet', text: 'Portability — export your data from Account settings (JSON or CSV) where available.' },
        { type: 'bullet', text: 'Correction — ask us to correct inaccurate or incomplete data.' },
        { type: 'bullet', text: 'Deletion — delete your account from Account settings (permanent removal via our delete-user service) or email us.' },
        { type: 'bullet', text: 'Withdraw Consent — withdraw consent for sensitive data processing at any time (deleting your account is the most complete way).' },
        { type: 'subheading', text: 'EU / UK Users (GDPR / UK GDPR)' },
        { type: 'bullet', text: 'Portability — receive your data in a structured, machine-readable format.' },
        { type: 'bullet', text: 'Restriction — restrict processing in certain circumstances.' },
        { type: 'bullet', text: 'Object — object to processing based on legitimate interests.' },
        { type: 'bullet', text: 'Supervisory Authority — lodge a complaint with your local data protection authority.' },
        { type: 'subheading', text: 'California Users (CCPA / CPRA)' },
        { type: 'bullet', text: 'Right to Know — what personal information is collected, used, disclosed.' },
        { type: 'bullet', text: 'Right to Delete — request deletion of your personal information.' },
        { type: 'bullet', text: 'Right to Opt-Out of Sale — we do not sell personal information.' },
        { type: 'bullet', text: 'Right to Non-Discrimination — we will not discriminate for exercising CCPA rights.' },
        { type: 'subheading', text: 'Pakistan Users (PECA 2016 / PDPB 2023 draft)' },
        { type: 'bullet', text: 'We comply with Pakistan\'s Electronic Crimes Act (PECA) 2016 data security obligations.' },
        { type: 'bullet', text: 'We are prepared to comply with the Personal Data Protection Bill (PDPB) 2023 requirements when enacted.' },
        { type: 'paragraph', text: 'To exercise any right, contact us at ' + LEGAL_EMAIL + '. We will respond within 30 days.' },
      ],
    },

    {
      num: '11', title: 'Children\'s Privacy',
      icon: 'happy-outline', colorToken: 'heart',
      blocks: [
        { type: 'paragraph', text:
          `${LEGAL_APP_NAME} is not directed to or intended for children under 13. ` +
          `We do not knowingly collect personal data from children under 13. ` +
          `Users aged 13–15 in EU/UK require verifiable parental or guardian consent ` +
          `before creating an account.`,
        },
        { type: 'callout', icon: 'warning-outline', variant: 'warning',
          text:
            'If you believe a child under 13 has provided us with personal data without parental consent, ' +
            'please contact us immediately at ' + LEGAL_EMAIL + ' and we will delete the data promptly.',
        },
      ],
    },

    {
      num: '12', title: 'International Data Transfers',
      icon: 'globe-outline', colorToken: 'info',
      blocks: [
        { type: 'paragraph', text:
          `Your data is stored on Supabase infrastructure, which may process data in the ` +
          `United States or European Union. By using the App, you consent to this transfer.`,
        },
        { type: 'bullet', text: 'Transfers outside Pakistan are made with appropriate contractual safeguards.' },
        { type: 'bullet', text: 'For EU/EEA users, transfers rely on Standard Contractual Clauses (SCCs) where applicable.' },
        { type: 'bullet', text: 'We ensure any processor we use provides adequate data protection guarantees.' },
      ],
    },

    {
      num: '13', title: 'Push Notifications, Diagnostics & Analytics',
      icon: 'notifications-outline', colorToken: 'accent',
      blocks: [
        { type: 'paragraph', text: 'Push notifications:' },
        { type: 'bullet', text: 'Opt-in only — we ask for permission before sending meal reminders or summaries.' },
        { type: 'bullet', text: 'You can revoke permission in device settings or turn off categories in App notification settings.' },
        { type: 'paragraph', text: 'Admin & broadcast messages:' },
        { type: 'bullet', text: 'We may send announcements you see in Inbox and as push notifications (e.g. product updates). You can disable pushes in device settings.' },
        { type: 'paragraph', text: 'Diagnostics & analytics:' },
        { type: 'bullet', text: 'Sentry (when enabled): crash reports, stack traces, app version, and device/OS metadata to fix stability issues.' },
        { type: 'bullet', text: 'Firebase Analytics (when enabled): event names such as sign-in or paywall views — not your food logs or health metrics.' },
        { type: 'bullet', text: 'We also store error reports in Supabase `error_logs` and events in `analytics` as a backup.' },
        { type: 'bullet', text: 'We do not sell analytics data or use health logs for advertising.' },
        { type: 'bullet', text: 'A short local queue of events may be kept on your device before upload.' },
      ],
    },

    {
      num: '14', title: 'Changes to This Policy',
      icon: 'refresh-outline', colorToken: 'accent',
      blocks: [
        { type: 'paragraph', text:
          `We may update this Privacy Policy periodically. For material changes, we will ` +
          `notify you via in-app alert or email at least 14 days in advance. ` +
          `Continued use after the effective date constitutes acceptance. ` +
          `You may always review the current policy in the App under Account → Privacy Policy.`,
        },
      ],
    },

    {
      num: '15', title: 'Contact & Complaints',
      icon: 'mail-outline', colorToken: 'success',
      blocks: [
        { type: 'paragraph', text: 'For privacy requests, data access, or complaints:' },
        { type: 'contact' },
        { type: 'paragraph', text:
          'EU/UK users may also contact their national data protection authority if they believe their rights have not been respected.',
        },
      ],
    },

  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// User Agreement & EULA
// ─────────────────────────────────────────────────────────────────────────────

export const USER_AGREEMENT: LegalDocument = {
  id: 'eula',
  title: 'User Agreement & EULA',
  navTitle: 'User Agreement',
  headerIcon: 'person-circle-outline',
  intro:
    `This User Agreement and End-User Licence Agreement ("Agreement") governs your use of the ` +
    `${LEGAL_APP_NAME} mobile application. By installing or using the App you confirm that you ` +
    `have read, understood, and agree to this Agreement, our Terms of Service, and our Privacy Policy. ` +
    `These three documents together constitute the complete legal agreement between you and ${LEGAL_APP_NAME}.`,
  pills: [
    { icon: 'checkmark-circle', text: 'Binding agreement' },
    { icon: 'checkmark-circle', text: 'EULA compliant' },
    { icon: 'checkmark-circle', text: 'App Store ready' },
  ],
  sections: [

    {
      num: '1', title: 'Licence Grant',
      icon: 'key-outline', colorToken: 'primary',
      blocks: [
        { type: 'paragraph', text:
          `Subject to the terms of this Agreement, ${LEGAL_APP_NAME} grants you a limited, ` +
          `non-exclusive, non-transferable, revocable licence to install and use the App ` +
          `on a device you own or control, solely for your personal, non-commercial purposes.`,
        },
        { type: 'callout', icon: 'information-circle-outline', variant: 'info',
          text:
            'This licence is personal to you. You may not transfer, sublicence, or resell this licence. ' +
            'Use of the App on a device you do not own requires the device owner\'s permission.',
        },
      ],
    },

    {
      num: '2', title: 'Licence Restrictions',
      icon: 'ban-outline', colorToken: 'error',
      blocks: [
        { type: 'paragraph', text: 'You may not:' },
        { type: 'bullet', text: 'Copy, modify, or create derivative works of the App or any part thereof.' },
        { type: 'bullet', text: 'Reverse engineer, decompile, disassemble, or attempt to derive the source code.' },
        { type: 'bullet', text: 'Remove, obscure, or alter any proprietary notices or labels.' },
        { type: 'bullet', text: 'Transfer, sublicence, lease, lend, rent, or otherwise distribute the App.' },
        { type: 'bullet', text: 'Use the App for any unlawful, fraudulent, or malicious purpose.' },
        { type: 'bullet', text: 'Use the App to develop a competing product.' },
      ],
    },

    {
      num: '3', title: 'Health & Medical Disclaimer',
      icon: 'medkit-outline', colorToken: 'error',
      blocks: [
        { type: 'callout', icon: 'warning-outline', variant: 'error',
          text:
            'THIS APP IS NOT A MEDICAL DEVICE AND DOES NOT PROVIDE MEDICAL ADVICE. ' +
            'Calorie and nutritional information is for general informational purposes only. ' +
            'Consult a doctor or registered dietitian before changing your diet or exercise habits.',
        },
        { type: 'bullet', text: 'Do not use the App as a substitute for professional medical care.' },
        { type: 'bullet', text: 'If you have a history of disordered eating, consult a healthcare provider before using any calorie tracker.' },
        { type: 'bullet', text: 'Nutritional data in the database is approximate and may not reflect home-prepared or restaurant-specific recipes.' },
        { type: 'bullet', text: 'AI food estimates are approximations — always confirm portion sizes independently.' },
      ],
    },

    {
      num: '4', title: 'Accuracy of Nutritional Data',
      icon: 'bar-chart-outline', colorToken: 'warning',
      blocks: [
        { type: 'paragraph', text:
          `The food database within ${LEGAL_APP_NAME} is compiled from publicly available ` +
          `nutritional databases and user contributions. We make no warranty regarding the ` +
          `accuracy, completeness, or suitability of any nutritional information.`,
        },
        { type: 'bullet', text: 'Calorie and macro values may vary significantly based on preparation method, brand, or portion size.' },
        { type: 'bullet', text: 'Automated food-match suggestions carry an inherent margin of error.' },
        { type: 'bullet', text: 'You are responsible for independently verifying any data that affects your health decisions.' },
        { type: 'callout', icon: 'information-circle-outline', variant: 'info',
          text: 'For medically-required precise dietary tracking, please use clinical-grade tools alongside this App.',
        },
      ],
    },

    {
      num: '5', title: 'Payments',
      icon: 'card-outline', colorToken: 'accent',
      blocks: [
        { type: 'paragraph', text: 'This App is currently provided free of charge and offers no subscriptions or in-app purchases.' },
        { type: 'bullet', text: 'Apple is not a party to this Agreement and has no obligation to provide support for the App.' },
        { type: 'bullet', text: 'If paid features are introduced in the future, applicable purchase and renewal terms will be disclosed in-app and processed by Apple or Google under their respective terms.' },
      ],
    },

    {
      num: '6', title: 'Third-Party Services & Platforms',
      icon: 'link-outline', colorToken: 'info',
      blocks: [
        { type: 'paragraph', text:
          `The App relies on Apple Inc., Google LLC, and Supabase Inc. By using the App:`,
        },
        { type: 'bullet', text: 'You acknowledge that Apple and Google are third-party beneficiaries of this Agreement for App Store / Google Play purchases.' },
        { type: 'bullet', text: 'Apple and Google have the right to enforce this Agreement against you as a third-party beneficiary.' },
        { type: 'bullet', text: 'We are solely responsible for the App and its content, not Apple or Google.' },
        { type: 'bullet', text: 'Apple has no obligation to furnish maintenance or support services for the App.' },
      ],
    },

    {
      num: '7', title: 'Ownership & Intellectual Property',
      icon: 'ribbon-outline', colorToken: 'chart5',
      blocks: [
        { type: 'paragraph', text:
          `The App, including all software, content, branding, and food database data, is ` +
          `owned by ${LEGAL_APP_NAME} and protected by Pakistani and international intellectual ` +
          `property laws. This Agreement does not transfer any ownership rights to you. ` +
          `All rights not expressly granted are reserved.`,
        },
      ],
    },

    {
      num: '8', title: 'Privacy & Data Collection',
      icon: 'lock-closed-outline', colorToken: 'primary',
      blocks: [
        { type: 'paragraph', text:
          `Your privacy is important to us. Our Privacy Policy (accessible in Account → Privacy Policy) ` +
          `explains what data is collected, how it is used, and your rights. ` +
          `By using the App, you consent to data collection and processing as described therein.`,
        },
        { type: 'bullet', text: 'Health data is processed only with your explicit consent and solely to provide App features.' },
        { type: 'bullet', text: 'We do not sell your personal data.' },
        { type: 'bullet', text: 'You may delete all your data at any time from App settings.' },
      ],
    },

    {
      num: '9', title: 'No Warranties',
      icon: 'alert-circle-outline', colorToken: 'textLight',
      blocks: [
        { type: 'callout', icon: 'information-circle-outline', variant: 'muted',
          text:
            'TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, THE APP IS PROVIDED ' +
            '"AS IS" WITHOUT WARRANTY OF ANY KIND. WE EXPRESSLY DISCLAIM ALL WARRANTIES, ' +
            'INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, ' +
            'AND NON-INFRINGEMENT.',
        },
        { type: 'paragraph', text:
          'We do not warrant that the App will be uninterrupted, error-free, or free from ' +
          'harmful components, or that nutritional data will be accurate or complete.',
        },
      ],
    },

    {
      num: '10', title: 'Limitation of Liability',
      icon: 'shield-half-outline', colorToken: 'textSecondary',
      blocks: [
        { type: 'paragraph', text:
          `To the fullest extent permitted by law, in no event shall ${LEGAL_APP_NAME} be liable ` +
          `for any indirect, incidental, consequential, punitive, or special damages, including ` +
          `but not limited to loss of profits, data, goodwill, or health outcomes arising from ` +
          `your use of the App.`,
        },
        { type: 'paragraph', text:
          `Our total aggregate liability under this Agreement shall not exceed the greater of ` +
          `(a) the total amount you paid for the App in the 12 months preceding the claim, ` +
          `or (b) PKR 1,000.`,
        },
        { type: 'callout', icon: 'information-circle-outline', variant: 'info',
          text:
            'Some jurisdictions do not allow exclusion of certain warranties or limitation of liability for personal injury. ' +
            'Local laws may give you additional rights not affected by this clause.',
        },
      ],
    },

    {
      num: '11', title: 'Indemnification',
      icon: 'hand-left-outline', colorToken: 'warning',
      blocks: [
        { type: 'paragraph', text:
          `You agree to indemnify, defend, and hold harmless ${LEGAL_APP_NAME} and its owner, ` +
          `developers, affiliates, and agents from any claims, losses, costs, or liabilities ` +
          `(including reasonable legal fees) arising out of: (a) your use of the App; ` +
          `(b) your violation of this Agreement; or (c) your infringement of any third-party rights.`,
        },
      ],
    },

    {
      num: '12', title: 'Termination of Licence',
      icon: 'close-circle-outline', colorToken: 'error',
      blocks: [
        { type: 'paragraph', text:
          `This Agreement is effective until terminated. Your rights under this Agreement will ` +
          `terminate automatically if you fail to comply with any term. Upon termination, ` +
          `you must cease all use of the App and delete all copies.`,
        },
        { type: 'paragraph', text:
          'You may also terminate this Agreement at any time by deleting your account and uninstalling the App.',
        },
        { type: 'paragraph', text:
          'Sections 3, 7, 9, 10, 11, and 13 survive termination.',
        },
      ],
    },

    {
      num: '13', title: 'Governing Law',
      icon: 'business-outline', colorToken: 'primary',
      blocks: [
        { type: 'paragraph', text:
          `This Agreement is governed by the laws of ${LEGAL_JURISDICTION}. ` +
          `Any disputes shall be resolved in the courts of ${LEGAL_COURT_CITY}, ` +
          `except where mandatory consumer protection laws of your country of residence apply.`,
        },
        { type: 'paragraph', text:
          `For Apple App Store users: Apple and ${LEGAL_APP_NAME} each acknowledge and agree ` +
          `that Apple is not responsible for addressing claims relating to the App, including ` +
          `product liability, legal compliance, or consumer protection.`,
        },
      ],
    },

    {
      num: '14', title: 'Entire Agreement & Updates',
      icon: 'documents-outline', colorToken: 'accent',
      blocks: [
        { type: 'paragraph', text:
          `This User Agreement, together with the Terms of Service and Privacy Policy, ` +
          `constitutes the entire agreement between you and ${LEGAL_APP_NAME} regarding ` +
          `your use of the App and supersedes all prior agreements.`,
        },
        { type: 'paragraph', text:
          `We may update this Agreement at any time. Continued use of the App after notice ` +
          `of changes constitutes acceptance. If you do not agree to the updated terms, ` +
          `you must stop using the App.`,
        },
      ],
    },

    {
      num: '15', title: 'Contact',
      icon: 'mail-outline', colorToken: 'success',
      blocks: [
        { type: 'paragraph', text: 'For questions about this Agreement or to exercise any rights:' },
        { type: 'contact' },
      ],
    },

  ],
};

export const MEDICAL_DISCLAIMER: LegalDocument = {
  id: 'disclaimer',
  title: 'Disclaimer',
  navTitle: 'Disclaimer',
  headerIcon: 'medkit-outline',
  intro:
    `${LEGAL_APP_NAME} is a general wellness and food-tracking tool. The numbers it shows are ` +
    `estimates to help you stay aware of your intake — they are not medical advice and not a diagnosis.`,
  pills: [
    { icon: 'information-circle', text: 'Estimates only' },
    { icon: 'medkit', text: 'Not medical advice' },
    { icon: 'heart', text: 'Consult a professional' },
    { icon: 'lock-closed', text: 'Database is protected' },
  ],
  sections: [
    {
      num: '1', title: 'Your numbers are estimates',
      icon: 'calculator-outline', colorToken: 'info',
      blocks: [
        { type: 'paragraph', text:
          `Calorie, macro, BMR, and TDEE targets are calculated from standard formulas ` +
          `(such as Mifflin–St Jeor) and general activity factors. They are approximations, not precise ` +
          `measurements of your body.` },
        { type: 'bullet', text: 'Everyone’s metabolism, body composition, and needs differ.' },
        { type: 'bullet', text: 'Treat the targets as a starting point and adjust based on your real results over time.' },
        { type: 'bullet', text: 'Food database values are best-effort estimates and may not match every product or preparation.' },
      ],
    },
    {
      num: '2', title: 'Not medical or professional advice',
      icon: 'medkit-outline', colorToken: 'warning',
      blocks: [
        { type: 'callout', icon: 'warning-outline', variant: 'warning',
          text: 'CaloriesDekho is not a medical device and does not provide medical, nutritional, diagnostic, or healthcare advice.' },
        { type: 'paragraph', text:
          `Nothing in the App should be used to diagnose, treat, cure, or prevent any condition, or as a ` +
          `substitute for advice from a qualified doctor, dietitian, or other healthcare professional.` },
      ],
    },
    {
      num: '3', title: 'When to seek professional guidance',
      icon: 'heart-outline', colorToken: 'heart',
      blocks: [
        { type: 'paragraph', text: 'Always consult a qualified professional before making significant changes to your diet or activity, especially if you:' },
        { type: 'bullet', text: 'Are pregnant or nursing.' },
        { type: 'bullet', text: 'Are under 18 years of age.' },
        { type: 'bullet', text: 'Have a medical condition, eating disorder, or take medication affecting metabolism or appetite.' },
        { type: 'bullet', text: 'Experience any concerning symptoms while changing your eating habits.' },
        { type: 'paragraph', text: 'By using CaloriesDekho, you acknowledge that you use it at your own discretion as a general guidance tool.' },
      ],
    },
    {
      num: '4', title: 'Our food database is protected',
      icon: 'lock-closed-outline', colorToken: 'error',
      blocks: [
        { type: 'callout', icon: 'lock-closed-outline', variant: 'error',
          text: `The ${LEGAL_APP_NAME} food database, including every dish entry and its calorie and macro values, is our proprietary property and is protected. It is provided to you only for your own personal tracking inside the App.` },
        { type: 'paragraph', text:
          `You may not, without our prior written permission, copy, scrape, extract, export, harvest, ` +
          `redistribute, republish, sell, license, or otherwise reuse any part of our food database, dish ` +
          `entries, or their nutrition values — whether for commercial use or for any other personal, local, ` +
          `or third-party use outside the App.` },
        { type: 'bullet', text: 'No automated scraping, bulk downloading, or reverse-engineering of the database or any dish’s macros.' },
        { type: 'bullet', text: 'No reusing our calorie or macro data to build, train, or populate another product, app, dataset, or service.' },
        { type: 'bullet', text: 'No commercial, resale, or public distribution of our dish information in any form.' },
        { type: 'paragraph', text:
          `The values shown to you are licensed for your individual use only and remain owned by us. ` +
          `Unauthorised use of our database is a breach of these terms and may infringe our intellectual ` +
          `property rights. If you want to use our data for any purpose beyond personal tracking, contact us first.` },
        { type: 'contact' },
      ],
    },
  ],
};
