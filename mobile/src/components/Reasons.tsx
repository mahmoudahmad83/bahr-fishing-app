import { Text, View } from 'react-native';
import { useApp } from '../lib/app-context';
import { reasonText } from '../lib/i18n';
import type { Reason } from '../lib/types';
import { colors } from './ui';

const STYLE = {
  good: { bg: '#e1f5f1', fg: '#0b6b60', mark: '+' },
  bad: { bg: '#ffe8e1', fg: '#b2361f', mark: '−' },
  info: { bg: '#f0ece3', fg: colors.muted, mark: '·' },
} as const;

/** The reasons behind a rating, as small coloured pills, so the fish are never a black box. */
export function Reasons({ reasons, onDark }: { reasons: Reason[]; onDark?: boolean }) {
  const { lang, wind } = useApp();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {reasons.map((r, i) => {
        const st = STYLE[r.kind];
        return (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: onDark ? 'rgba(255,255,255,0.14)' : st.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Text style={{ color: onDark ? colors.white : st.fg, fontWeight: '800' }}>{st.mark}</Text>
            <Text style={{ color: onDark ? colors.white : st.fg, fontWeight: '600', fontSize: 13 }}>{reasonText(lang, r, (v) => wind(v))}</Text>
          </View>
        );
      })}
    </View>
  );
}
