import * as SunCalc from 'suncalc';
import type { Key } from './i18n';

/** Sun and moon worked out on the phone (SunCalc, BSD-2), so it costs nothing and works offline. */
export function sunMoon(date: Date, lat: number, lon: number) {
  const sun = SunCalc.getTimes(date, lat, lon);
  const moon = SunCalc.getMoonTimes(date, lat, lon);
  const illum = SunCalc.getMoonIllumination(date);
  return {
    sunrise: sun.sunrise,
    sunset: sun.sunset,
    moonrise: moon.rise ?? null,
    moonset: moon.set ?? null,
    moonFraction: illum.fraction,
    phaseKey: phaseKey(illum.phase),
  };
}

function phaseKey(p: number): Key {
  if (p < 0.03 || p > 0.97) return 'phase_new';
  if (p < 0.22) return 'phase_waxing_crescent';
  if (p < 0.28) return 'phase_first_quarter';
  if (p < 0.47) return 'phase_waxing_gibbous';
  if (p < 0.53) return 'phase_full';
  if (p < 0.72) return 'phase_waning_gibbous';
  if (p < 0.78) return 'phase_last_quarter';
  return 'phase_waning_crescent';
}
