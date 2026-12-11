import { useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import MapView, { Callout, Marker, type LongPressEvent } from 'react-native-maps';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { useCachedQuery } from '../../lib/query';
import type { Spot } from '../../lib/types';
import { colors, s } from '../../components/ui';

// Hurghada, from El Gouna in the north to Makadi Bay in the south.
const HURGHADA = { latitude: 27.18, longitude: 33.83, latitudeDelta: 0.45, longitudeDelta: 0.35 };
const PIN = { shore: '#0b6e99', pier: '#7c3aed', boat: '#d97706' } as const;

export default function MapScreen() {
  const { t } = useApp();
  const map = useRef<MapView>(null);
  const spots = useCachedQuery<Spot[]>('spots', api.spots);

  function addSpot(e: LongPressEvent) {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    router.push({ pathname: '/spot/edit', params: { lat: latitude.toFixed(6), lon: longitude.toFixed(6) } });
  }

  async function goToMe() {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    map.current?.animateToRegion({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, latitudeDelta: 0.08, longitudeDelta: 0.08 });
  }

  return (
    <View style={{ flex: 1 }}>
      <MapView ref={map} style={{ flex: 1 }} initialRegion={HURGHADA} onLongPress={addSpot} showsUserLocation mapType="hybrid">
        {(spots.data ?? []).map((sp) => (
          <Marker key={sp.id} coordinate={{ latitude: sp.lat, longitude: sp.lon }} pinColor={PIN[sp.type]}>
            <Callout onPress={() => router.push(`/spot/${sp.id}`)}>
              <View style={{ padding: 4, maxWidth: 200 }}>
                <Text style={{ fontWeight: '700' }}>{sp.name}</Text>
                <Text style={s.small}>{t(`type_${sp.type}`)}{sp.isMine ? '' : ' · ' + t('sharedBy', { name: sp.ownerName ?? '' })}</Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View style={{ backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 8, padding: 8, flexShrink: 1 }}>
          <Text style={{ color: colors.ink }}>{t('longPressHint')}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('myLocation')} onPress={goToMe}
          style={{ backgroundColor: colors.white, borderRadius: 24, width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginStart: 8 }}>
          <Text style={{ fontSize: 22, color: colors.sea }}>⌖</Text>
        </Pressable>
      </View>
    </View>
  );
}
