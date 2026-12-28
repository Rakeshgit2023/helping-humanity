import { Tabs } from 'expo-router';
import { Heart, Home, MessageCircle, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { selectTotalUnread, useChatStore } from '@/features/chat/store/chatStore';
import { usePendingReviews } from '@/features/review/hooks/useReviews';
import { useAuthStore } from '@/store/authStore';
import { brand } from '@/theme';

/** The four bottom tabs. Full-screen flows (raise form, live search) sit above this in a Stack. */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const chatUnread = useChatStore(selectTotalUnread);
  // Requesters: reviews they still owe also need their attention on Activity.
  const isUser = useAuthStore((s) => s.user?.role === 'user');
  const reviewsOwed = usePendingReviews(isUser).owed.length;
  const unread = chatUnread + (isUser ? reviewsOwed : 0);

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
          // grow with the device's bottom inset (home indicator / gesture bar)
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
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
          tabBarBadge: unread > 0 ? (unread > 9 ? '9+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: brand.clay, color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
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
