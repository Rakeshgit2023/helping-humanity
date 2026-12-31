import { Tabs } from 'expo-router';
import { Heart, Home, MessageCircle, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useChatStore } from '@/features/chat/store/chatStore';
import { brand } from '@/theme';

/** The four bottom tabs. Full-screen flows (raise form, live search) sit above this in a Stack. */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  // Room under the labels: the home indicator / gesture bar, or a little breathing space
  // on phones with none (3-button Android, older iPhones, web).
  const bottomPad = Math.max(insets.bottom, 10);
  const unread = useChatStore((s) => Object.values(s.unread).reduce((a, b) => a + b, 0));

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: brand.teal,
        tabBarInactiveTintColor: '#9A9181',
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: brand.line,
          // Icon + label need ~52px; the inset is added on top so they never get clipped.
          height: 58 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen
        name="home/index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="impact/index"
        options={{
          title: 'Impact',
          tabBarIcon: ({ color, size }) => <Heart size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="activity/index"
        options={{
          title: 'Activity',
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: brand.clay, fontSize: 10, fontWeight: '800' },
          tabBarIcon: ({ color, size }) => <MessageCircle size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile/index"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
      {/* reachable by route, but no tab button */}
      <Tabs.Screen name="settings/index" options={{ href: null }} />
    </Tabs>
  );
}
