import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useApp } from '../lib/app-context';
import { scoreColor, weekdayOf } from '../lib/format';
import type { ScoredHour } from '../lib/types';
import { Card, colors, s } from './ui';

const PAD = { left: 34, right: 8 };
const STRIP = 8; // score strip height
const PANEL = 90;
const GAP = 22;

/**
 * 7 days of wind (line, gusts dotted) and waves (filled), with your limits dashed
 * and a strip of hourly scores on top. Time runs left to right in both languages.
 */
export function ForecastChart({ hours, maxWindKmh, maxWaveM }: { hours: ScoredHour[]; maxWindKmh: number; maxWaveM: number }) {
  const { t, lang, me } = useApp();
  const [width, setWidth] = useState(0);
  const knots = me?.units === 'knots';
  const k = (kmh: number) => (knots ? kmh / 1.852 : kmh);

  if (hours.length < 2) return null;
  const w = Math.max(0, width - PAD.left - PAD.right);
  const x = (i: number) => PAD.left + (i / (hours.length - 1)) * w;

  const winds = hours.map((h) => h.hour.windKmh ?? 0);
  const gusts = hours.map((h) => h.hour.gustKmh ?? 0);
  const windTop = niceMax(k(Math.max(maxWindKmh * 1.2, ...gusts)));
  const waves = hours.map((h) => h.hour.waveM);
  const hasWaves = waves.some((v) => v != null);
  const waveTop = niceMax(Math.max(maxWaveM * 1.2, ...waves.map((v) => v ?? 0)));

  const windY0 = STRIP + 6;
  const waveY0 = windY0 + PANEL + GAP;
  const height = waveY0 + PANEL + 18;
  const yWind = (v: number) => windY0 + PANEL - (k(v) / windTop) * PANEL;
  const yWave = (v: number) => waveY0 + PANEL - (v / waveTop) * PANEL;

  const line = (vals: number[], y: (v: number) => number) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const waveArea = hasWaves
    ? `M${x(0)},${yWave(0)}` + waves.map((v, i) => `L${x(i).toFixed(1)},${yWave(v ?? 0).toFixed(1)}`).join('') + `L${x(hours.length - 1)},${yWave(0)}Z`
    : '';

  // Day boundaries at Cairo midnight.
  const dayStarts = hours
    .map((h, i) => ({ i, d: new Date(h.hour.time) }))
    .filter(({ d }) => cairoHour(d) === 0);

  const unit = knots ? 'kn' : 'km/h';
  // Days 1 to 3 (today + 2) are firm; everything after the third Cairo midnight is an early guess.
  const earlyFrom = dayStarts[2]?.i ?? null;

  return (
    <Card title={t('forecast7')}>
      <View style={{ direction: 'ltr' }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={height}>
            {hours.map((h, i) => (
              <Rect key={i} x={x(i)} y={0} width={w / hours.length + 0.5} height={STRIP} fill={scoreColor(h.score)} rx={1} />
            ))}

            {dayStarts.map(({ i, d }) => (
              <G key={i}>
                <Line x1={x(i)} x2={x(i)} y1={STRIP} y2={waveY0 + PANEL} stroke={colors.line} strokeWidth={1} />
                {x(i) + 22 < PAD.left + w && <SvgText x={x(i) + 3} y={height - 4} fontSize={10} fill={colors.muted}>{weekdayOf(d, lang)}</SvgText>}
              </G>
            ))}

            {earlyFrom != null && (
              <G>
                <Rect x={x(earlyFrom)} y={STRIP} width={PAD.left + w - x(earlyFrom)} height={waveY0 + PANEL - STRIP} fill="#f1ebdd" fillOpacity={0.7} />
                <SvgText x={x(earlyFrom) + 4} y={STRIP + 14} fontSize={10} fill="#7a6a45" fontWeight="700">{t('earlyGuess')}</SvgText>
              </G>
            )}

            <Axis y0={windY0} top={windTop} label={unit} />
            <Line x1={PAD.left} x2={PAD.left + w} y1={yWind(maxWindKmh)} y2={yWind(maxWindKmh)} stroke={colors.bad} strokeDasharray="4 3" />
            <Path d={line(gusts, yWind)} stroke={colors.sea} strokeOpacity={0.45} strokeWidth={1} strokeDasharray="2 2" fill="none" />
            <Path d={line(winds, yWind)} stroke={colors.sea} strokeWidth={2.2} fill="none" strokeLinejoin="round" />

            <Axis y0={waveY0} top={waveTop} label="m" />
            {hasWaves && (
              <>
                <Path d={waveArea} fill={colors.lagoon} fillOpacity={0.22} stroke={colors.lagoon} strokeWidth={1.5} />
                <Line x1={PAD.left} x2={PAD.left + w} y1={yWave(maxWaveM)} y2={yWave(maxWaveM)} stroke={colors.bad} strokeDasharray="4 3" />
              </>
            )}
          </Svg>
        )}
      </View>
      <Text style={[s.small, { marginTop: 6 }]}>
        {t('wind')} ({unit}) · {t('waves')} (m) · - - - {t('myLimits')}
      </Text>
    </Card>
  );
}

function Axis({ y0, top, label }: { y0: number; top: number; label: string }) {
  return (
    <G>
      <SvgText x={2} y={y0 + 9} fontSize={10} fill={colors.muted}>{fmt(top)}</SvgText>
      <SvgText x={2} y={y0 + PANEL / 2 + 4} fontSize={10} fill={colors.muted}>{label}</SvgText>
      <SvgText x={2} y={y0 + PANEL} fontSize={10} fill={colors.muted}>0</SvgText>
      <Line x1={PAD.left} x2={PAD.left} y1={y0} y2={y0 + PANEL} stroke={colors.line} />
      <Line x1={PAD.left} x2="100%" y1={y0 + PANEL} y2={y0 + PANEL} stroke={colors.line} />
    </G>
  );
}

const fmt = (v: number) => (v < 10 ? v.toFixed(1).replace(/\.0$/, '') : String(Math.round(v)));

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function cairoHour(d: Date): number {
  try {
    return Number(d.toLocaleString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', hour12: false })) % 24;
  } catch {
    return d.getHours();
  }
}
