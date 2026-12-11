import { Text, View } from 'react-native';
import { useApp } from '../lib/app-context';
import { reasonText } from '../lib/i18n';
import type { Reason } from '../lib/types';
import { colors } from './ui';

const MARK = { good: '+', bad: '−', info: '·' } as const;

/** The written reasons behind a score, so the number is never a black box. */
export function Reasons({ reasons }: { reasons: Reason[] }) {
  const { lang, wind } = useApp();
  return (
    <View style={{ gap: 4 }}>
      {reasons.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={{ color: colors[r.kind], fontWeight: '700', width: 12, textAlign: 'center' }}>{MARK[r.kind]}</Text>
          <Text style={{ color: colors.ink, flex: 1 }}>{reasonText(lang, r, (v) => wind(v))}</Text>
        </View>
      ))}
    </View>
  );
}
