import { I18nManager, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { scoreColor } from '../lib/format';

const BODY = 'M30 10C24.5 1.5 12.5 1 7.5 10C12.5 19 24.5 18.5 30 10Z';
const TAIL = 'M8.5 10L1 3.2L3.2 10L1 16.8Z';
const FIN = 'M15 4.2C17 1.8 20.5 1.6 22 3.6Z';

/** A small fish, swimming in the reading direction. */
export function FishIcon({ size = 20, color, filled = true, eye = true }: { size?: number; color: string; filled?: boolean; eye?: boolean }) {
  const w = size * 1.6;
  return (
    <View style={{ width: w, height: size, transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] }}>
      <Svg width={w} height={size} viewBox="0 0 32 20">
        <Path d={TAIL} fill={filled ? color : 'none'} stroke={color} strokeWidth={filled ? 0 : 1.4} strokeLinejoin="round" />
        <Path d={FIN} fill={filled ? color : 'none'} stroke={color} strokeWidth={filled ? 0 : 1.2} />
        <Path d={BODY} fill={filled ? color : 'none'} stroke={color} strokeWidth={filled ? 0 : 1.4} />
        {eye && <Circle cx={24.5} cy={8.4} r={1.5} fill={filled ? '#ffffff' : color} />}
      </Svg>
    </View>
  );
}

/** 1 to 5 fish: how good a fishing time is. Filled fish take the score's colour; the rest are faint outlines. */
export function FishRating({ score, size = 16, faint = 'rgba(19,38,47,0.18)', gap = 3 }: { score: number; size?: number; faint?: string; gap?: number }) {
  const c = scoreColor(score);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${score}/5`} style={{ flexDirection: 'row', alignItems: 'center', gap }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <FishIcon key={i} size={size} color={i <= score ? c : faint} filled={i <= score} eye={i <= score} />
      ))}
    </View>
  );
}
