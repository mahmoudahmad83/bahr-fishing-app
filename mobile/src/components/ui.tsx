import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';

export const colors = {
  sea: '#0a5c7a',
  seaDark: '#073b52',
  lagoon: '#12a594',
  foam: '#e3f4f3',
  coral: '#ff6b4a',
  coralSoft: '#ffe8e1',
  sand: '#fbf6ec',
  card: '#ffffff',
  ink: '#13262f',
  muted: '#5b6b73',
  line: '#ece4d4',
  white: '#ffffff',
  good: '#0f8a7c',
  bad: '#d9422b',
  info: '#5b6b73',
  warn: '#fff1d6',
};

export function Card({ title, children, style, right, icon }: { title?: string; children: ReactNode; style?: ViewStyle; right?: ReactNode; icon?: ReactNode }) {
  return (
    <View style={[s.card, style]}>
      {(title || right) && (
        <View style={s.cardHead}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
            {icon}
            {title ? <Text style={s.cardTitle}>{title}</Text> : null}
          </View>
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

export function Button({ title, onPress, kind = 'primary', disabled, busy, icon }: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'ghost'; disabled?: boolean; busy?: boolean; icon?: ReactNode;
}) {
  const bg = { primary: colors.coral, secondary: colors.white, danger: colors.white, ghost: 'transparent' }[kind];
  const fg = { primary: colors.white, secondary: colors.sea, danger: colors.bad, ghost: colors.sea }[kind];
  const border = kind === 'secondary' ? colors.line : kind === 'danger' ? '#f3c9c0' : 'transparent';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [s.button, { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        kind === 'primary' && s.lift]}
    >
      {busy ? <ActivityIndicator color={fg} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {icon}
          <Text style={[s.buttonText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Field({ label, ...props }: { label: string } & TextInputProps) {
  return (
    <View style={{ marginBottom: 14 }}>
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
            <Text style={{ color: on ? colors.white : colors.ink, fontWeight: on ? '700' : '500' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Two or three options in one rounded track. */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={s.segment}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)}
            style={[s.segmentItem, on && { backgroundColor: colors.white, ...s.lift }]}>
            <Text style={{ color: on ? colors.sea : colors.muted, fontWeight: '700' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** − value + for limits, so nobody has to type decimals on a boat. */
export function Stepper({ label, value, step, min, max, format, onChange }: {
  label: string; value: number; step: number; min: number; max: number; format: (v: number) => string; onChange: (v: number) => void;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
      <Text style={{ color: colors.ink, fontWeight: '600', flex: 1 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="−" onPress={() => set(value - step)} style={s.stepBtn}><Text style={s.stepTxt}>−</Text></Pressable>
        <Text style={{ minWidth: 76, textAlign: 'center', fontWeight: '800', fontSize: 16, color: colors.ink }}>{format(value)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="+" onPress={() => set(value + step)} style={s.stepBtn}><Text style={s.stepTxt}>+</Text></Pressable>
      </View>
    </View>
  );
}

export function Banner({ text, kind = 'warn' }: { text: string; kind?: 'warn' | 'error' }) {
  return (
    <View style={[s.banner, kind === 'error' && { backgroundColor: colors.coralSoft }]}>
      <Text style={{ color: colors.ink }}>{text}</Text>
    </View>
  );
}

export function Loading({ text }: { text?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.sand }}>
      <ActivityIndicator color={colors.sea} />
      {text ? <Text style={{ marginTop: 8, color: colors.muted }}>{text}</Text> : null}
    </View>
  );
}

export function Row({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <View style={s.row}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {icon}
        <Text style={{ color: colors.muted }}>{label}</Text>
      </View>
      <Text style={{ color: colors.ink, fontWeight: '700' }}>{value}</Text>
    </View>
  );
}

/** A small rounded tile: icon, big value, small label. */
export function Stat({ label, value, sub, icon, dark }: { label: string; value: string; sub?: string; icon?: ReactNode; dark?: boolean }) {
  return (
    <View style={[s.stat, dark && { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.16)' }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon}
        <Text style={{ color: dark ? '#cfe6ee' : colors.muted, fontSize: 12, fontWeight: '600' }}>{label}</Text>
      </View>
      <Text style={{ color: dark ? colors.white : colors.ink, fontSize: 20, fontWeight: '800', marginTop: 4 }} numberOfLines={1}>{value}</Text>
      {sub ? <Text style={{ color: dark ? '#cfe6ee' : colors.muted, fontSize: 12 }} numberOfLines={1}>{sub}</Text> : null}
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sand },
  scroll: { padding: 16, paddingBottom: 48, gap: 14 },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: colors.line },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  lift: { shadowColor: '#073b52', shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  button: { paddingVertical: 13, paddingHorizontal: 18, borderRadius: 999, alignItems: 'center', justifyContent: 'center', minHeight: 50, borderWidth: 1 },
  buttonText: { fontWeight: '800', fontSize: 16 },
  label: { color: colors.muted, marginBottom: 6, fontWeight: '600', textAlign: 'left' },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.ink, textAlign: 'auto' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  segment: { flexDirection: 'row', backgroundColor: '#efe8da', borderRadius: 999, padding: 4 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 999 },
  stepBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.foam, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { fontSize: 22, color: colors.sea, fontWeight: '700', lineHeight: 24 },
  banner: { backgroundColor: colors.warn, borderRadius: 14, padding: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  stat: { flex: 1, backgroundColor: colors.sand, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.line },
  muted: { color: colors.muted },
  small: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  h1: { fontSize: 26, fontWeight: '800', color: colors.ink },
});
