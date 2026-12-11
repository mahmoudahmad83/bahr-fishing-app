import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { scoreColor } from '../lib/format';

export const colors = {
  sea: '#0b6e99',
  seaDark: '#084c6b',
  sand: '#f7f3ea',
  ink: '#1f2933',
  muted: '#5f6b76',
  line: '#e3ded2',
  white: '#ffffff',
  good: '#15803d',
  bad: '#b42318',
  info: '#5f6b76',
  warn: '#fff4e5',
};

export function Card({ title, children, style, right }: { title?: string; children: ReactNode; style?: ViewStyle; right?: ReactNode }) {
  return (
    <View style={[s.card, style]}>
      {(title || right) && (
        <View style={s.cardHead}>
          {title ? <Text style={s.cardTitle}>{title}</Text> : <View />}
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

export function Button({ title, onPress, kind = 'primary', disabled, busy }: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger'; disabled?: boolean; busy?: boolean;
}) {
  const bg = kind === 'primary' ? colors.sea : kind === 'danger' ? colors.bad : colors.white;
  const fg = kind === 'secondary' ? colors.sea : colors.white;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [s.button, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        kind === 'secondary' && { borderWidth: 1, borderColor: colors.sea }]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[s.buttonText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...props }: { label: string } & TextInputProps) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} style={s.input} {...props} />
    </View>
  );
}

export function Chips<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void;
}) {
  return (
    <View style={s.chips}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[s.chip, on && { backgroundColor: colors.sea, borderColor: colors.sea }]}
          >
            <Text style={{ color: on ? colors.white : colors.ink }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Banner({ text, kind = 'warn' }: { text: string; kind?: 'warn' | 'error' }) {
  return (
    <View style={[s.banner, kind === 'error' && { backgroundColor: '#fde8e8' }]}>
      <Text style={{ color: colors.ink }}>{text}</Text>
    </View>
  );
}

export function ScoreBadge({ score, label, size = 'md' }: { score: number; label?: string; size?: 'sm' | 'md' | 'lg' }) {
  const d = size === 'lg' ? 56 : size === 'md' ? 36 : 26;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: scoreColor(score), alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.white, fontWeight: '700', fontSize: d * 0.45 }}>{score}</Text>
      </View>
      {label ? <Text style={{ color: colors.ink, fontWeight: '600' }}>{label}</Text> : null}
    </View>
  );
}

export function Loading({ text }: { text?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <ActivityIndicator color={colors.sea} />
      {text ? <Text style={{ marginTop: 8, color: colors.muted }}>{text}</Text> : null}
    </View>
  );
}

export function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={{ color: colors.muted }}>{label}</Text>
      <Text style={{ color: colors.ink, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sand },
  scroll: { padding: 16, paddingBottom: 48, gap: 12 },
  card: { backgroundColor: colors.white, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.line },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  button: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center', minHeight: 46 },
  buttonText: { fontWeight: '700', fontSize: 15 },
  label: { color: colors.muted, marginBottom: 4, textAlign: 'left' },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.ink, textAlign: 'auto' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  banner: { backgroundColor: colors.warn, borderRadius: 10, padding: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  muted: { color: colors.muted },
  small: { color: colors.muted, fontSize: 12 },
  h1: { fontSize: 22, fontWeight: '700', color: colors.ink },
});
