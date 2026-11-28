import { Tabs } from 'expo-router/js-tabs';
import { Ionicons } from '@expo/vector-icons';
import { Text } from 'react-native';
import { colors } from '../../lib/theme';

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
        tabBarActiveTintColor: colors.orange,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          ...tab('Catalog', 'basket'),
          headerTitle: () => (
            <Text style={{ color: colors.orange, fontSize: 22, fontWeight: '800', fontFamily: 'serif' }}>BerryHub</Text>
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
