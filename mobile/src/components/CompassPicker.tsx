import { Pressable, Text, View } from 'react-native';
import { useApp } from '../lib/app-context';
import { compass } from '../lib/format';
import { colors } from './ui';

const DIRS = [0, 45, 90, 135, 180, 225, 270, 315];

/** Pick which way the shore faces, in 8 compass points laid out as a compass rose. */
export function CompassPicker({ value, onChange }: { value: number | null; onChange: (deg: number) => void }) {
  const { lang } = useApp();
  const size = 180;
  const r = 66;
  return (
    <View style={{ width: size, height: size, alignSelf: 'center', direction: 'ltr' }}>
      <View style={{ position: 'absolute', left: size / 2 - 36, top: size / 2 - 36, width: 72, height: 72, borderRadius: 36, backgroundColor: '#e9e2d0', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 22, color: colors.sea, transform: [{ rotate: `${value ?? 0}deg` }], opacity: value == null ? 0.2 : 1 }}>↑</Text>
      </View>
      {DIRS.map((d) => {
        const rad = (d * Math.PI) / 180;
        const on = value === d;
        return (
          <Pressable
            key={d}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(d)}
            style={{
              position: 'absolute',
              left: size / 2 + r * Math.sin(rad) - 20,
              top: size / 2 - r * Math.cos(rad) - 20,
              width: 40, height: 40, borderRadius: 20,
              alignItems: 'center', justifyContent: 'center',
              backgroundColor: on ? colors.sea : colors.white,
              borderWidth: 1, borderColor: on ? colors.sea : colors.line,
            }}
          >
            <Text style={{ color: on ? colors.white : colors.ink, fontWeight: '600', fontSize: 12 }}>{compass(d, lang)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
