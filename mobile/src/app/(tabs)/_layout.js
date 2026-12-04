import { Tabs } from 'expo-router/js-tabs';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'react-native';
import { colors } from '../../lib/theme';

// The full logo is 1534 x 412 pixels, so at 32 high it is about 119 wide.
const LOGO = { source: require('../../../assets/images/berryhub-logo-full.png'), width: 119, height: 32 };

const tab = (title, icon) => ({
  title,
  tabBarIcon: ({ color, size }) => <Ionicons name={icon} size={size - 2} color={color} />,
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg, borderBottomWidth: 0, shadowOpacity: 0, elevation: 0 },
        headerTintColor: colors.text,
        headerTitleAlign: 'left',
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          ...tab('Catalog', 'basket'),
          headerTitle: () => (
            <Image
              source={LOGO.source}
              style={{ width: LOGO.width, height: LOGO.height }}
              resizeMode="contain"
              accessibilityLabel="Berry Hub"
            />
          ),
        }}
      />
      <Tabs.Screen name="sellers" options={tab('Sellers', 'people')} />
      <Tabs.Screen name="chats" options={tab('Chat', 'chatbubbles')} />
      <Tabs.Screen name="favorites" options={tab('Favorites', 'heart')} />
      <Tabs.Screen name="more" options={tab('More', 'menu')} />
    </Tabs>
  );
}
