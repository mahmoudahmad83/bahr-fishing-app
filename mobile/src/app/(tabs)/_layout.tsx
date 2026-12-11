import { Tabs } from 'expo-router';
import { useApp } from '../../lib/app-context';
import { colors } from '../../components/ui';
import { HookIcon, MapIcon, PinIcon, SlidersIcon } from '../../components/Icons';

export default function TabsLayout() {
  const { t } = useApp();
  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: colors.seaDark },
      headerTintColor: colors.white,
      headerTitleStyle: { fontWeight: '800' },
      headerShadowVisible: false,
      tabBarActiveTintColor: colors.coral,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelStyle: { fontWeight: '700' },
      tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.line },
      sceneStyle: { backgroundColor: colors.sand },
    }}>
      <Tabs.Screen name="index" options={{ title: t('tabMap'), tabBarIcon: ({ color }) => <MapIcon color={String(color)} /> }} />
      <Tabs.Screen name="spots" options={{ title: t('tabSpots'), tabBarIcon: ({ color }) => <PinIcon color={String(color)} /> }} />
      <Tabs.Screen name="catches" options={{ title: t('tabCatches'), tabBarIcon: ({ color }) => <HookIcon color={String(color)} /> }} />
      <Tabs.Screen name="settings" options={{ title: t('tabSettings'), tabBarIcon: ({ color }) => <SlidersIcon color={String(color)} /> }} />
    </Tabs>
  );
}
