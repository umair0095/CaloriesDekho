import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, Modal, ScrollView, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { hapticSelection, hapticMedium } from '../../utils/haptics';
import { sanitizeTextInput } from '../../utils/sanitize';
import { appAlert } from '../../lib/appAlert';
import logger from '../../utils/logger';
import type { User } from '../../types';
import { paper, paperFont, usePaperTheme } from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

const COUNTRY_CODES: { label: string; code: string }[] = [
  { label: 'Pakistan', code: '+92' },
  { label: 'UK', code: '+44' },
  { label: 'Scotland', code: '+44' },
  { label: 'Wales', code: '+44' },
  { label: 'USA', code: '+1' },
  { label: 'Canada', code: '+1' },
  { label: 'Dubai (UAE)', code: '+971' },
  { label: 'Norway', code: '+47' },
  { label: 'Germany', code: '+49' },
  { label: 'France', code: '+33' },
  { label: 'Russia', code: '+7' },
  { label: 'Ireland', code: '+353' },
  { label: 'India', code: '+91' },
  { label: 'Japan', code: '+81' },
  { label: 'China', code: '+86' },
];

interface Props {
  visible: boolean;
  user: User;
  onUserUpdate: (u: User) => Promise<void> | void;
  onClose: () => void;
}

/** Split a stored phone string into a known country code + the rest of the number. */
function parsePhone(raw?: string): { code: string; number: string } {
  const s = (raw ?? '').trim();
  if (!s) return { code: '+92', number: '' };
  // Longest matching code first so +971 wins over +9, etc.
  const codes = [...new Set(COUNTRY_CODES.map((c) => c.code))].sort((a, b) => b.length - a.length);
  for (const c of codes) {
    if (s.startsWith(c)) return { code: c, number: s.slice(c.length).trim() };
  }
  return { code: '+92', number: s };
}

export default function EditProfileScreen({ visible, user, onUserUpdate, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  const themeName = usePaperTheme();
  const st = useMemo(makeStyles, [themeName]);

  const initialName = user.name ?? '';
  const firstSpace = initialName.indexOf(' ');
  const [firstName, setFirstName] = useState(firstSpace === -1 ? initialName : initialName.slice(0, firstSpace));
  const [lastName, setLastName] = useState(firstSpace === -1 ? '' : initialName.slice(firstSpace + 1));
  const parsed = parsePhone(user.phoneNumber);
  const [phoneCode, setPhoneCode] = useState(parsed.code);
  // Two countries can share a code (UK/Scotland/Wales +44) — track the label to highlight the chosen row.
  const [phoneLabel, setPhoneLabel] = useState(COUNTRY_CODES.find((c) => c.code === parsed.code)?.label ?? '');
  const [phoneNumber, setPhoneNumber] = useState(parsed.number);
  const [codeOpen, setCodeOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const first = firstName.trim();
    if (!first) { appAlert('Name required', 'Please enter at least a first name.'); return; }
    Keyboard.dismiss();
    setSaving(true);
    try {
      const fullName = [first, lastName.trim()].filter(Boolean).join(' ');
      const num = phoneNumber.trim();
      const phone = num ? `${phoneCode} ${num}` : undefined;
      await onUserUpdate({ ...user, name: fullName, phoneNumber: phone });
      void hapticMedium();
      onClose();
    } catch (e) {
      logger.error('Edit profile save:', e);
      appAlert('Save failed', 'Could not update your profile. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const avatarInitial = (firstName || user.name || 'U').charAt(0).toUpperCase();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: paper.pageBg, paddingTop: insets.top }}>
        <View style={st.header}>
          <TouchableOpacity onPress={onClose} style={st.back} accessibilityLabel="Back">
            <Icon name="chevron-back" size={18} color={paper.text3} />
          </TouchableOpacity>
          <Text style={[st.title, { fontFamily: ff(paperFont.serif) }]}>Edit profile</Text>
        </View>

        <SmoothScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 + insets.bottom }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={st.avatarWrap}>
            <View style={st.avatar}>
              <Text style={[st.avatarInitial, { fontFamily: ff(paperFont.serif) }]}>{avatarInitial}</Text>
            </View>
          </View>

          <Text style={[st.label, { fontFamily: ff(paperFont.bodySemibold) }]}>FIRST NAME</Text>
          <TextInput
            value={firstName}
            onChangeText={(t) => setFirstName(sanitizeTextInput(t, 60))}
            placeholder="First name"
            placeholderTextColor={paper.muted3}
            autoCapitalize="words"
            style={[st.input, { fontFamily: ff(paperFont.body) }]}
          />

          <Text style={[st.label, { fontFamily: ff(paperFont.bodySemibold) }]}>LAST NAME</Text>
          <TextInput
            value={lastName}
            onChangeText={(t) => setLastName(sanitizeTextInput(t, 60))}
            placeholder="Last name"
            placeholderTextColor={paper.muted3}
            autoCapitalize="words"
            style={[st.input, { fontFamily: ff(paperFont.body) }]}
          />

          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginBottom: 10, marginLeft: 2 }}>
            <Text style={[st.label, { fontFamily: ff(paperFont.bodySemibold), marginBottom: 0, marginLeft: 0 }]}>PHONE NUMBER</Text>
            <Text style={[st.optional, { fontFamily: ff(paperFont.body) }]}>optional</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 18 }}>
            <TouchableOpacity style={st.codeBtn} activeOpacity={0.8} onPress={() => { void hapticSelection(); setCodeOpen((v) => !v); Keyboard.dismiss(); }}>
              <Text numberOfLines={1} style={[st.codeBtnText, { fontFamily: ff(paperFont.body) }]}>{phoneCode}</Text>
              <Icon name={codeOpen ? 'chevron-up' : 'chevron-down'} size={14} color={paper.muted} />
            </TouchableOpacity>
            <TextInput
              value={phoneNumber}
              onChangeText={(t) => setPhoneNumber(sanitizeTextInput(t, 24))}
              placeholder="300 1234567"
              placeholderTextColor={paper.muted3}
              keyboardType="phone-pad"
              style={[st.input, { flex: 1, marginBottom: 0, fontFamily: ff(paperFont.body) }]}
            />
          </View>
          {codeOpen ? (
            <View style={st.codePanel}>
              <ScrollView style={{ maxHeight: 220 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
                {COUNTRY_CODES.map((c) => {
                  const on = c.label === phoneLabel;
                  return (
                    <TouchableOpacity
                      key={c.label}
                      style={st.codeRow}
                      onPress={() => { void hapticSelection(); setPhoneCode(c.code); setPhoneLabel(c.label); setCodeOpen(false); }}
                    >
                      <Text style={[st.codeRowText, { fontFamily: ff(on ? paperFont.bodySemibold : paperFont.body), color: on ? paper.accent : paper.text3 }]}>
                        {c.label}
                      </Text>
                      <Text style={[st.codeRowCode, { fontFamily: ff(paperFont.body), color: on ? paper.accent : paper.muted }]}>{c.code}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <Text style={[st.label, { fontFamily: ff(paperFont.bodySemibold) }]}>EMAIL</Text>
          <View style={[st.input, st.inputDisabled]}>
            <Text numberOfLines={1} style={[st.disabledText, { fontFamily: ff(paperFont.body) }]}>{user.email}</Text>
          </View>
          <Text style={[st.emailCaption, { fontFamily: ff(paperFont.body) }]}>Email can't be changed</Text>

          <TouchableOpacity style={st.saveBtn} activeOpacity={0.85} disabled={saving} onPress={save}>
            <Text style={[st.saveText, { fontFamily: ff(paperFont.bodySemibold) }]}>{saving ? 'Saving…' : 'Save'}</Text>
          </TouchableOpacity>
        </SmoothScrollView>
      </View>
    </Modal>
  );
}

const makeStyles = () => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 12 },
  back: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, color: paper.text },

  avatarWrap: { alignItems: 'center', marginTop: 6, marginBottom: 24 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: paper.chipBg, borderWidth: 1, borderColor: paper.border, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontSize: 34, color: paper.text2 },

  label: { fontSize: 11, letterSpacing: 0.8, color: paper.muted2, marginBottom: 8, marginLeft: 2 },
  optional: { fontSize: 10, color: paper.muted3 },
  input: { borderWidth: 1, borderColor: paper.borderStrong, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, color: paper.text2, backgroundColor: paper.surface, marginBottom: 18 },
  inputDisabled: { backgroundColor: paper.chipBg, justifyContent: 'center', marginBottom: 6 },
  disabledText: { fontSize: 15, color: paper.muted },
  emailCaption: { fontSize: 11.5, color: paper.muted3, marginLeft: 2, marginBottom: 8 },

  codeBtn: { width: 96, borderWidth: 1, borderColor: paper.borderStrong, borderRadius: 14, backgroundColor: paper.surface, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  codeBtnText: { fontSize: 14, color: paper.text3 },
  codePanel: { borderWidth: 1, borderColor: paper.border, borderRadius: 14, backgroundColor: paper.surface, padding: 6, marginTop: -8, marginBottom: 18 },
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 10, borderRadius: 10 },
  codeRowText: { fontSize: 14 },
  codeRowCode: { fontSize: 13 },

  saveBtn: { height: 52, borderRadius: 16, backgroundColor: paper.accent, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  saveText: { fontSize: 15, color: '#fff' },
});
