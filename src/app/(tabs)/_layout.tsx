import { Tabs } from 'expo-router/js-tabs';
import { useWindowDimensions } from 'react-native';

import { TabBar } from '@/ui/tab-bar';
import { useColors, wideBreakpoint } from '@/ui/theme';

export default function TabsLayout() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= wideBreakpoint;
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        // Tab screens draw their own large serif titles, so the navigation header is hidden.
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        animation: 'fade',
        sceneStyle: { backgroundColor: c.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="people" options={{ title: 'People' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
