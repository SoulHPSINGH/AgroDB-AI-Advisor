import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../store/authStore';
import { AppStackParamList, AuthStackParamList } from './types';
import { MainTabs } from './MainTabs';

// Auth Screens
import { SplashScreen } from '../screens/auth/SplashScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { OTPScreen } from '../screens/auth/OTPScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';

// Advisor & Calculators
import { CropRecommendationDetailsScreen } from '../screens/advisor/CropRecommendationDetailsScreen';
import { NPKCalculatorScreen } from '../screens/advisor/NPKCalculatorScreen';
import { SeedCalculatorScreen } from '../screens/advisor/SeedCalculatorScreen';
import { WaterCalculatorScreen } from '../screens/advisor/WaterCalculatorScreen';
import { ProfitCalculatorScreen } from '../screens/advisor/ProfitCalculatorScreen';

// AI
import { AIAdvisoryReportScreen } from '../screens/ai/AIAdvisoryReportScreen';
import { VoiceAssistantScreen } from '../screens/ai/VoiceAssistantScreen';

// Farmers
import { FarmersRegistryScreen } from '../screens/farmers/FarmersRegistryScreen';
import { AddFarmerScreen } from '../screens/farmers/AddFarmerScreen';
import { FarmerProfileScreen } from '../screens/farmers/FarmerProfileScreen';
import { EditFarmerScreen } from '../screens/farmers/EditFarmerScreen';
import { FarmerQRCardScreen } from '../screens/farmers/FarmerQRCardScreen';

// Farms
import { FarmRegistryScreen } from '../screens/farms/FarmRegistryScreen';
import { AddFarmScreen } from '../screens/farms/AddFarmScreen';
import { FarmDetailsScreen } from '../screens/farms/FarmDetailsScreen';

// Crops & Records
import { CropMasterScreen } from '../screens/crops/CropMasterScreen';
import { FarmRecordsScreen } from '../screens/records/FarmRecordsScreen';
import { AddFarmRecordScreen } from '../screens/records/AddFarmRecordScreen';
import { CropHistoryScreen } from '../screens/records/CropHistoryScreen';

// Analytics & Reports
import { NutrientAnalyticsScreen } from '../screens/analytics/NutrientAnalyticsScreen';
import { OverallAnalyticsScreen } from '../screens/analytics/OverallAnalyticsScreen';
import { ReportsDashboardScreen } from '../screens/reports/ReportsDashboardScreen';
import { PDFReportPreviewScreen } from '../screens/reports/PDFReportPreviewScreen';

// Additional Professional Modules
import { WeatherDashboardScreen } from '../screens/extras/WeatherDashboardScreen';
import { MarketPricesScreen } from '../screens/extras/MarketPricesScreen';
import { FertilizerInventoryScreen } from '../screens/extras/FertilizerInventoryScreen';
import { IrrigationSchedulerScreen } from '../screens/extras/IrrigationSchedulerScreen';
import { NotificationsScreen } from '../screens/extras/NotificationsScreen';
import { SettingsScreen } from '../screens/extras/SettingsScreen';
import { AdminDashboardScreen } from '../screens/extras/AdminDashboardScreen';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, user } = useAuthStore();

  return (
    <NavigationContainer>
      {!isAuthenticated ? (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Splash" component={SplashScreen} />
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
          <AuthStack.Screen name="OTPVerification" component={OTPScreen} />
          <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        </AuthStack.Navigator>
      ) : (
        <AppStack.Navigator screenOptions={{ headerShown: false }}>
          <AppStack.Screen name="MainTabs" component={MainTabs} />

          {/* Crop Advisor & Calculators */}
          <AppStack.Screen name="CropRecommendationDetails" component={CropRecommendationDetailsScreen} />
          <AppStack.Screen name="NPKCalculator" component={NPKCalculatorScreen} />
          <AppStack.Screen name="SeedCalculator" component={SeedCalculatorScreen} />
          <AppStack.Screen name="WaterCalculator" component={WaterCalculatorScreen} />
          <AppStack.Screen name="ProfitCalculator" component={ProfitCalculatorScreen} />

          {/* AI Agronomist */}
          <AppStack.Screen name="AIAdvisoryReport" component={AIAdvisoryReportScreen} />
          <AppStack.Screen name="VoiceAssistant" component={VoiceAssistantScreen} />

          {/* Farmer Management */}
          <AppStack.Screen name="FarmersRegistry" component={FarmersRegistryScreen} />
          <AppStack.Screen name="AddFarmer" component={AddFarmerScreen} />
          <AppStack.Screen name="FarmerProfile" component={FarmerProfileScreen} />
          <AppStack.Screen name="EditFarmer" component={EditFarmerScreen} />
          <AppStack.Screen name="FarmerQRCard" component={FarmerQRCardScreen} />

          {/* Farm Management */}
          <AppStack.Screen name="FarmRegistry" component={FarmRegistryScreen} />
          <AppStack.Screen name="AddFarm" component={AddFarmScreen} />
          <AppStack.Screen name="FarmDetails" component={FarmDetailsScreen} />

          {/* Crop Master & Farm Records */}
          <AppStack.Screen name="CropMaster" component={CropMasterScreen} />
          <AppStack.Screen name="FarmRecords" component={FarmRecordsScreen} />
          <AppStack.Screen name="AddFarmRecord" component={AddFarmRecordScreen} />
          <AppStack.Screen name="CropHistory" component={CropHistoryScreen} />

          {/* Analytics & Reports */}
          <AppStack.Screen name="NutrientAnalytics" component={NutrientAnalyticsScreen} />
          <AppStack.Screen name="OverallAnalytics" component={OverallAnalyticsScreen} />
          <AppStack.Screen name="ReportsDashboard" component={ReportsDashboardScreen} />
          <AppStack.Screen name="PDFReportPreview" component={PDFReportPreviewScreen} />

          {/* Additional Modules */}
          <AppStack.Screen name="WeatherDashboard" component={WeatherDashboardScreen} />
          <AppStack.Screen name="MarketPrices" component={MarketPricesScreen} />
          <AppStack.Screen name="FertilizerInventory" component={FertilizerInventoryScreen} />
          <AppStack.Screen name="IrrigationScheduler" component={IrrigationSchedulerScreen} />
          <AppStack.Screen name="Notifications" component={NotificationsScreen} />
          <AppStack.Screen name="Settings" component={SettingsScreen} />
          {user?.role === 'admin' ? (
            <AppStack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
          ) : null}
        </AppStack.Navigator>
      )}
    </NavigationContainer>
  );
};
