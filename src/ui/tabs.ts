import type { Href } from 'expo-router';

import type { IconName } from './kit';

/** The app's three sections, shared by the bottom tab bar and the side rail. */
export const TABS: { name: string; title: string; href: Href; icons: [outline: IconName, solid: IconName] }[] = [
  { name: 'index', title: 'Today', href: '/', icons: ['today-outline', 'today'] },
  { name: 'people', title: 'People', href: '/people', icons: ['people-outline', 'people'] },
  { name: 'settings', title: 'Settings', href: '/settings', icons: ['settings-outline', 'settings'] },
];

/** The section a path belongs to. People and their medicines all sit under People. */
export function tabForPath(pathname: string): string {
  if (pathname.startsWith('/settings')) return 'settings';
  if (pathname.startsWith('/people') || pathname.startsWith('/person') || pathname.startsWith('/med')) return 'people';
  return 'index';
}
