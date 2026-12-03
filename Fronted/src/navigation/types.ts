import { RecommendedCropItem, AIAdvisory, GeneratedReport } from '../types';

export type AuthStackParamList = {
  Splash: undefined;
  Login: undefined;
  Register: undefined;
  OTPVerification: { phone?: string } | undefined;
  ForgotPassword: undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  CropAdvisorTab: { preselectedFarmerId?: number; preselectedFarmId?: number } | undefined;
  FarmersTab: undefined;
  AIDoctorTab: { initialPrompt?: string; cropName?: string; farmerId?: number } | undefined;
  ProfileTab: undefined;
};

export type AppStackParamList = {
  MainTabs: undefined;
  // Advisor & Calculators
  CropRecommendationDetails: { item: RecommendedCropItem; landAreaHa: number; inputSummary: Record<string, any>; farmerId?: number; farmId?: number };
  NPKCalculator: { cropId?: number; cropName?: string } | undefined;
  SeedCalculator: { cropId?: number; cropName?: string } | undefined;
  WaterCalculator: { cropId?: number; cropName?: string } | undefined;
  ProfitCalculator: { cropId?: number; cropName?: string } | undefined;
  // AI
  AIAdvisoryReport: { advisory?: AIAdvisory } | undefined;
  VoiceAssistant: undefined;
  // Farmers
  FarmersRegistry: undefined;
  AddFarmer: undefined;
  FarmerProfile: { farmerId: number };
  EditFarmer: { farmerId: number };
  FarmerQRCard: { farmerId: number };
  // Farms
  FarmRegistry: { farmerId?: number } | undefined;
  AddFarm: { farmerId?: number } | undefined;
  FarmDetails: { farmId: number };
  // Crops & Records
  CropMaster: undefined;
  FarmRecords: { farmerId?: number; farmId?: number } | undefined;
  AddFarmRecord: { farmId?: number; cropId?: number } | undefined;
  CropHistory: { farmerId?: number; farmId?: number } | undefined;
  // Analytics & Reports
  NutrientAnalytics: { cropId?: number } | undefined;
  OverallAnalytics: undefined;
  ReportsDashboard: undefined;
  PDFReportPreview: { report: GeneratedReport };
  // Additional Modules
  WeatherDashboard: undefined;
  MarketPrices: undefined;
  FertilizerInventory: undefined;
  IrrigationScheduler: undefined;
  Notifications: undefined;
  Settings: undefined;
  AdminDashboard: undefined;
};
