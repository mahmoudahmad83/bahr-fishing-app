import { Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useApp } from '../lib/app-context';
import { relationKey, type Key } from '../lib/i18n';
import { arrowRotation, compass, fixed, scoreColor } from '../lib/format';
import type { ScoredHour, Spot } from '../lib/types';
import { FishRating } from './Fish';
import { ThermoIcon, WaveIcon } from './Icons';
import { Reasons } from './Reasons';
import { Card, colors, Row, Stat } from './ui';

/** Top of the spot screen: the spot, its fish rating right now, and the three numbers anglers check first. */
export function SpotHero({ spot, now }: { spot: Spot; now: ScoredHour | null }) {
  const { t, lang, wind } = useApp();
  const h = now?.hour;
  const verdict = now ? (now.overLimit ? t('overLimit') : t(`score_${now.score}` as Key)) : '–';
  const facing = spot.shoreFacingDeg != null ? ' · ' + t('facing', { dir: compass(spot.shoreFacingDeg, lang) }) : '';

  return (
    <View style={{ backgroundColor: colors.seaDark, paddingHorizontal: 18, paddingTop: 6, paddingBottom: 46, overflow: 'hidden' }}>
      <Svg style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="sea" x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor="#073b52" />
            <Stop offset="1" stopColor="#0d7a8f" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#sea)" />
        <Path d="M0 93 C 18 87, 32 99, 50 93 S 82 87, 100 93 L100 100 L0 100Z" fill={colors.sand} />
      </Svg>

      <Text style={{ color: colors.white, fontSize: 28, fontWeight: '800' }} numberOfLines={2}>{spot.name}</Text>
      <Text style={{ color: '#bfe1ea', marginTop: 2 }}>{t(`type_${spot.type}`)}{facing}</Text>

      <View style={{ marginTop: 18 }}>
        <Text style={{ color: '#bfe1ea', fontWeight: '700', fontSize: 13 }}>{t('rightNow')}</Text>
        {now && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, gap: 10, flexWrap: 'wrap' }}>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
              <FishRating score={now.score} size={20} />
            </View>
            <Text style={{ color: colors.white, fontSize: 24, fontWeight: '800' }}>{verdict}</Text>
          </View>
        )}
      </View>

      {h && (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Stat dark label={t('windLabel')} value={wind(h.windKmh)}
            sub={`${compass(h.windFromDeg, lang)}${now!.windRelation !== 'none' ? ' · ' + t(relationKey(now!.windRelation)) : ''}`}
            icon={h.windFromDeg != null ? <Text style={{ color: colors.white, fontSize: 14, transform: [{ rotate: arrowRotation(h.windFromDeg) }] }}>↑</Text> : undefined} />
          <Stat dark label={t('waves')} value={h.waveM == null ? '–' : fixed(h.waveM, 1, ' m')} sub={h.wavePeriodS == null ? undefined : fixed(h.wavePeriodS, 0, ' s')} icon={<WaveIcon color="#cfe6ee" size={14} />} />
          <Stat dark label={t('seaTemp')} value={fixed(h.seaTempC, 1, '°')} sub="°C" icon={<ThermoIcon color="#cfe6ee" size={14} />} />
        </View>
      )}
      {now && <View style={{ height: 4, borderRadius: 2, backgroundColor: scoreColor(now.score), marginTop: 14, width: 48 }} />}
    </View>
  );
}

export function WhyCard({ now }: { now: ScoredHour }) {
  const { t } = useApp();
  return (
    <Card title={t('whyScore')}>
      <Reasons reasons={now.reasons} />
    </Card>
  );
}

export function DetailsCard({ now }: { now: ScoredHour }) {
  const { t, lang, wind } = useApp();
  const h = now.hour;
  const trend = now.pressureChange3h == null ? '' : ` (${now.pressureChange3h > 0 ? '+' : ''}${now.pressureChange3h.toFixed(1)}/3h)`;
  return (
    <Card title={t('details')}>
      <Row label={t('gusts')} value={wind(h.gustKmh)} />
      <Row label={t('swell')} value={h.swellM == null ? '–' : `${fixed(h.swellM, 1, ' m')} · ${fixed(h.swellPeriodS, 0, ' s')}`} />
      <Row label={t('airTemp')} value={fixed(h.airTempC, 0, ' °C')} />
      <Row label={t('pressure')} value={`${fixed(h.pressureHpa, 0, ' hPa')}${trend}`} />
      <Row label={t('seaLevel')} value={fixed(h.seaLevelM, 2, ' m')} />
      <Row label={t('current')} value={h.currentKmh == null ? '–' : `${wind(h.currentKmh)} → ${compass(h.currentToDeg, lang)}`} />
    </Card>
  );
}
