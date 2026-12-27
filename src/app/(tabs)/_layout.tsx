import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/ui/tab-bar';
import { TABS } from '@/ui/tabs';
import { useColors, useWide } from '@/ui/theme';

export default function TabsLayout() {
  const c = useColors();
  const wide = useWide();
  return (
    <Tabs
      // Wide screens navigate with the side rail in the root layout, which stays put on every page.
      tabBar={(props) => (wide ? null : <TabBar {...props} />)}
      screenOptions={{
        // Tab screens draw their own large titles, so the navigation header is hidden.
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: c.background },
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
      ))}
    </Tabs>
  );
}
