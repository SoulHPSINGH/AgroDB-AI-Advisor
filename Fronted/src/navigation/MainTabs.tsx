import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { t } from '../constants/i18n';
import { useAppStore } from '../store/appStore';
import { MainTabParamList } from './types';
import { HomeDashboardScreen } from '../screens/dashboard/HomeDashboardScreen';
import { CropAdvisorScreen } from '../screens/advisor/CropAdvisorScreen';
import { FarmersRegistryScreen } from '../screens/farmers/FarmersRegistryScreen';
import { CropDoctorScreen } from '../screens/ai/CropDoctorScreen';
import { UserProfileScreen } from '../screens/extras/UserProfileScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();

export const MainTabs: React.FC = () => {
  const language = useAppStore((s) => s.language);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ color, size, focused }) => {
          const iconMap: Record<keyof MainTabParamList, [any, any]> = {
            HomeTab: ['home', 'home-outline'],
            CropAdvisorTab: ['leaf', 'leaf-outline'],
            FarmersTab: ['people', 'people-outline'],
            AIDoctorTab: ['medkit', 'medkit-outline'],
            ProfileTab: ['person', 'person-outline'],
          };
          const [active, idle] = iconMap[route.name];
          return <Ionicons name={focused ? active : idle} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="HomeTab" component={HomeDashboardScreen} options={{ tabBarLabel: t(language, 'home') }} />
      <Tab.Screen name="CropAdvisorTab" component={CropAdvisorScreen} options={{ tabBarLabel: t(language, 'cropAdvisor') }} />
      <Tab.Screen name="FarmersTab" component={FarmersRegistryScreen} options={{ tabBarLabel: t(language, 'farmers') }} />
      <Tab.Screen name="AIDoctorTab" component={CropDoctorScreen} options={{ tabBarLabel: t(language, 'aiDoctor') }} />
      <Tab.Screen name="ProfileTab" component={UserProfileScreen} options={{ tabBarLabel: t(language, 'profile') }} />
    </Tab.Navigator>
  );
};
