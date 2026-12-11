import { Text, View } from 'react-native';
import { useApp } from '../lib/app-context';
import { timeOf } from '../lib/format';
import { sunMoon } from '../lib/sunmoon';
import { MoonIcon, SunIcon } from './Icons';
import { Card, colors, s } from './ui';

export function SunMoonCard({ lat, lon }: { lat: number; lon: number }) {
  const { t, lang } = useApp();
  const sm = sunMoon(new Date(), lat, lon);
  const time = (d: Date | null) => (d && !isNaN(d.getTime()) ? timeOf(d, lang) : '–');
  return (
    <Card title={t('sunMoon')}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={[tile, { backgroundColor: '#fff4dc' }]}>
          <SunIcon color="#e8a600" />
          <Text style={big}>{time(sm.sunrise)}</Text><Text style={s.small}>{t('sunrise')}</Text>
          <Text style={[big, { marginTop: 6 }]}>{time(sm.sunset)}</Text><Text style={s.small}>{t('sunset')}</Text>
        </View>
        <View style={[tile, { backgroundColor: '#eceaf7' }]}>
          <MoonIcon color="#5b55a6" />
          <Text style={big}>{Math.round(sm.moonFraction * 100)}%</Text><Text style={s.small}>{t(sm.phaseKey)}</Text>
          <Text style={[s.small, { marginTop: 6 }]}>↑ {time(sm.moonrise)}   ↓ {time(sm.moonset)}</Text>
        </View>
      </View>
    </Card>
  );
}

const tile = { flex: 1, borderRadius: 16, padding: 12, gap: 2 } as const;
const big = { fontSize: 20, fontWeight: '800' as const, color: colors.ink, marginTop: 6 };
