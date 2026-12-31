import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as Clipboard from 'expo-clipboard';
import { type ReactNode, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { toDateStr, toTimeStr } from './lib';

export const C = { bg: '#F4F6F9', card: '#FFFFFF', line: '#E2E8F0', text: '#0F172A', sub: '#64748B', blue: '#2563EB', soft: '#EFF6FF', red: '#E11D48' };

// react-native-web에는 Alert가 없어 개발용 웹 화면에서만 브라우저 창으로 대신한다.
const web = Platform.OS === 'web';
export const notify = (title: string, body?: string) => (web ? window.alert([title, body].filter(Boolean).join('\n')) : Alert.alert(title, body));
export function confirm(title: string, body: string, action: string, run: () => void) {
  if (web) return void (window.confirm(`${title}\n${body}`) && run());
  Alert.alert(title, body, [{ text: '취소', style: 'cancel' }, { text: action, style: 'destructive', onPress: run }]);
}

export function T({ s = 14, w = '400', c = C.text, style, children, lines }: {
  s?: number; w?: TextStyle['fontWeight']; c?: string; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number;
}) {
  return <Text numberOfLines={lines} style={[{ fontSize: s, fontWeight: w, color: c, lineHeight: Math.round(s * 1.4) }, style]}>{children}</Text>;
}
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[st.card, style]}>{children}</View>;
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[st.row, style]}>{children}</View>;
export const Empty = ({ children }: { children: ReactNode }) => <T c={C.sub} style={{ textAlign: 'center', paddingVertical: 28 }}>{children}</T>;

export function Btn({ label, onPress, kind = 'main', disabled }: { label: string; onPress: () => void; kind?: 'main' | 'soft'; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [st.btn, { backgroundColor: kind === 'main' ? C.blue : C.soft, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}>
      <T s={15} w="700" c={kind === 'main' ? '#fff' : C.blue}>{label}</T>
    </Pressable>
  );
}
export function Chip({ label, on, onPress, color = C.blue }: { label: string; on?: boolean; onPress?: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress} disabled={!onPress} hitSlop={4}
      style={[st.chip, on && { backgroundColor: color, borderColor: color }]}>
      <T s={13} w="600" c={on ? '#fff' : '#334155'}>{label}</T>
    </Pressable>
  );
}
export const Tag = ({ label, color }: { label: string; color: string }) => (
  <View style={{ backgroundColor: `${color}1A`, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}><T s={12} w="700" c={color}>{label}</T></View>
);
export function Icon({ name, label, onPress, color = C.sub, size = 20 }: { name: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; color?: string; size?: number }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={10} style={{ padding: 4 }}><Ionicons name={name} size={size} color={color} /></Pressable>;
}

export type Field = {
  key: string; label: string; type?: 'text' | 'phone' | 'pin' | 'multiline' | 'number' | 'date' | 'time' | 'choice' | 'multi'; hint?: string;
  options?: { value: string; label: string }[]; required?: boolean; paste?: boolean;
};
export type Values = Record<string, string>;
export type FormSpec = { title: string; action: string; fields: Field[]; initial?: Values; submit: (v: Values) => void | Promise<unknown> };

/** 모든 입력 창이 함께 쓰는 폼. multi 값은 쉼표로 이어 붙인 문자열이다. */
export function FormSheet({ spec, close }: { spec: FormSpec; close: () => void }) {
  const [v, setV] = useState<Values>(spec.initial ?? {});
  const [busy, setBusy] = useState(false);
  const missing = spec.fields.some((f) => f.required && !v[f.key]?.trim());
  const set = (key: string, value: string) => setV((old) => ({ ...old, [key]: value }));
  const send = async () => {
    setBusy(true);
    // submit이 false를 돌려주면 창을 닫지 않는다(입력값 유지)
    const result = await spec.submit(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()])));
    setBusy(false);
    if (result !== false) close();
  };
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Row style={{ padding: 16, justifyContent: 'space-between' }}>
              <T s={19} w="800">{spec.title}</T>
              <Icon name="close" label="닫기" onPress={close} size={26} />
            </Row>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 16 }}>
              {spec.fields.map((f) => (
                <View key={f.key} style={{ gap: 6 }}>
                  <T s={13} w="700" c="#475569">{f.label}</T>
                  <Input f={f} value={v[f.key] ?? ''} set={(x) => set(f.key, x)} />
                  {f.paste && <Btn kind="soft" label="붙여넣기" onPress={async () => set(f.key, await Clipboard.getStringAsync())} />}
                </View>
              ))}
              <Btn label={busy ? '잠시만요...' : spec.action} disabled={missing || busy} onPress={send} />
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function Input({ f, value, set }: { f: Field; value: string; set: (v: string) => void }) {
  if (f.type === 'choice' || f.type === 'multi') {
    const picked = value ? value.split(',') : [];
    const press = (x: string) => set(f.type === 'choice' ? x : (picked.includes(x) ? picked.filter((p) => p !== x) : [...picked, x]).join());
    return <Row style={{ flexWrap: 'wrap', gap: 8 }}>{f.options?.map((o) => <Chip key={o.value} label={o.label} on={picked.includes(o.value)} onPress={() => press(o.value)} />)}</Row>;
  }
  if ((f.type === 'date' || f.type === 'time') && !web) return <When mode={f.type} value={value} set={set} />;
  return (
    <TextInput accessibilityLabel={f.label} value={value} multiline={f.type === 'multiline'} placeholderTextColor="#94A3B8"
      placeholder={f.hint ?? (f.type === 'date' ? '2027-03-01' : f.type === 'time' ? '14:00' : undefined)}
      keyboardType={f.type === 'number' || f.type === 'pin' ? 'number-pad' : f.type === 'phone' ? 'phone-pad' : 'default'}
      secureTextEntry={f.type === 'pin'} maxLength={f.type === 'pin' ? 6 : undefined}
      autoComplete={f.type === 'phone' ? 'tel' : f.type === 'pin' ? 'current-password' : undefined}
      onChangeText={(x) => set(f.type === 'number' ? x.replace(/\D/g, '') : x)}
      style={[st.input, f.type === 'multiline' && { minHeight: 96, textAlignVertical: 'top' }]} />
  );
}

function When({ mode, value, set }: { mode: 'date' | 'time'; value: string; set: (v: string) => void }) {
  const format = mode === 'date' ? toDateStr : toTimeStr;
  const date = value ? new Date(mode === 'date' ? `${value}T00:00:00` : `2000-01-01T${value}:00`) : new Date();
  const change = (_: unknown, d: Date) => set(format(d));
  const start = () => (Platform.OS === 'android' ? DateTimePickerAndroid.open({ mode, value: date, onValueChange: change, is24Hour: true }) : set(format(date)));
  return (
    <Row style={{ gap: 12 }}>
      {value && Platform.OS === 'ios'
        ? <DateTimePicker mode={mode} value={date} onValueChange={change} display="compact" locale="ko-KR" />
        : <Chip label={value || (mode === 'date' ? '날짜 고르기' : '시간 고르기')} onPress={start} />}
      {!!value && <Pressable accessibilityRole="button" onPress={() => set('')} hitSlop={8}><T s={13} c={C.sub}>지우기</T></Pressable>}
    </Row>
  );
}

export const st = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  btn: { borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center' },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff', paddingHorizontal: 13, paddingVertical: 8 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.text },
});
