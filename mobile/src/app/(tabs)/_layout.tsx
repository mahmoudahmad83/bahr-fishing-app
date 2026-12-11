import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { useApp } from '../../lib/app-context';
import { colors } from '../../components/ui';

const icon = (glyph: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;

export default function TabsLayout() {
  const { t } = useApp();
  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: colors.sea },
      headerTintColor: colors.white,
      tabBarActiveTintColor: colors.sea,
      sceneStyle: { backgroundColor: colors.sand },
    }}>
      <Tabs.Screen name="index" options={{ title: t('tabMap'), tabBarIcon: icon('◎') }} />
      <Tabs.Screen name="spots" options={{ title: t('tabSpots'), tabBarIcon: icon('⚑') }} />
      <Tabs.Screen name="catches" options={{ title: t('tabCatches'), tabBarIcon: icon('≋') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabSettings'), tabBarIcon: icon('⚙') }} />
    </Tabs>
  );
}
