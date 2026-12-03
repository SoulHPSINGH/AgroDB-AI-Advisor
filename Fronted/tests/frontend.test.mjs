import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const FRONTED_ROOT = path.resolve(import.meta.dirname, '..');

test('All required frontend modules and 39 screens exist', () => {
  const expectedFiles = [
    'src/constants/colors.ts',
    'src/constants/config.ts',
    'src/constants/i18n.ts',
    'src/store/authStore.ts',
    'src/store/appStore.ts',
    'src/services/api.ts',
    'src/services/authService.ts',
    'src/services/farmerService.ts',
    'src/services/farmService.ts',
    'src/services/cropService.ts',
    'src/services/farmRecordService.ts',
    'src/services/recommendationService.ts',
    'src/services/calculatorService.ts',
    'src/services/aiService.ts',
    'src/services/analyticsService.ts',
    'src/services/reportService.ts',
    'src/services/extrasService.ts',
    'src/navigation/RootNavigator.tsx',
    'src/navigation/MainTabs.tsx',
    // Auth (5)
    'src/screens/auth/SplashScreen.tsx',
    'src/screens/auth/LoginScreen.tsx',
    'src/screens/auth/RegisterScreen.tsx',
    'src/screens/auth/OTPScreen.tsx',
    'src/screens/auth/ForgotPasswordScreen.tsx',
    // Dashboard (1)
    'src/screens/dashboard/HomeDashboardScreen.tsx',
    // Advisor & Calculators (6)
    'src/screens/advisor/CropAdvisorScreen.tsx',
    'src/screens/advisor/CropRecommendationDetailsScreen.tsx',
    'src/screens/advisor/NPKCalculatorScreen.tsx',
    'src/screens/advisor/SeedCalculatorScreen.tsx',
    'src/screens/advisor/WaterCalculatorScreen.tsx',
    'src/screens/advisor/ProfitCalculatorScreen.tsx',
    // AI (3)
    'src/screens/ai/CropDoctorScreen.tsx',
    'src/screens/ai/AIAdvisoryReportScreen.tsx',
    'src/screens/ai/VoiceAssistantScreen.tsx',
    // Farmers (5)
    'src/screens/farmers/FarmersRegistryScreen.tsx',
    'src/screens/farmers/AddFarmerScreen.tsx',
    'src/screens/farmers/FarmerProfileScreen.tsx',
    'src/screens/farmers/EditFarmerScreen.tsx',
    'src/screens/farmers/FarmerQRCardScreen.tsx',
    // Farms (3)
    'src/screens/farms/FarmRegistryScreen.tsx',
    'src/screens/farms/AddFarmScreen.tsx',
    'src/screens/farms/FarmDetailsScreen.tsx',
    // Crops & Records (4)
    'src/screens/crops/CropMasterScreen.tsx',
    'src/screens/records/FarmRecordsScreen.tsx',
    'src/screens/records/AddFarmRecordScreen.tsx',
    'src/screens/records/CropHistoryScreen.tsx',
    // Analytics & Reports (4)
    'src/screens/analytics/NutrientAnalyticsScreen.tsx',
    'src/screens/analytics/OverallAnalyticsScreen.tsx',
    'src/screens/reports/ReportsDashboardScreen.tsx',
    'src/screens/reports/PDFReportPreviewScreen.tsx',
    // Additional Professional Modules (8)
    'src/screens/extras/WeatherDashboardScreen.tsx',
    'src/screens/extras/MarketPricesScreen.tsx',
    'src/screens/extras/FertilizerInventoryScreen.tsx',
    'src/screens/extras/IrrigationSchedulerScreen.tsx',
    'src/screens/extras/NotificationsScreen.tsx',
    'src/screens/extras/UserProfileScreen.tsx',
    'src/screens/extras/SettingsScreen.tsx',
    'src/screens/extras/AdminDashboardScreen.tsx',
  ];

  for (const rel of expectedFiles) {
    const full = path.join(FRONTED_ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing expected frontend file: ${rel}`);
  }
});

test('i18n supports both English and Hindi keys consistently', () => {
  const i18nSource = fs.readFileSync(path.join(FRONTED_ROOT, 'src/constants/i18n.ts'), 'utf8');
  assert.match(i18nSource, /en:\s*\{/);
  assert.match(i18nSource, /hi:\s*\{/);
  assert.match(i18nSource, /फसल सलाहकार/);
  assert.match(i18nSource, /Smart Crop Recommendation/);
});

test('Frontend does not contain hardcoded Groq API keys or legacy Gemini/SQL references', () => {
  const filesToCheck = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) filesToCheck.push(full);
    }
  }
  walk(path.join(FRONTED_ROOT, 'src'));

  for (const file of filesToCheck) {
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(!content.includes('gsk_'), `Found potential hardcoded Groq API key in ${file}`);
    assert.ok(!content.includes('api.groq.com'), `Frontend must not call Groq directly (${file})`);
    assert.ok(!/gemini/i.test(content), `Found legacy Gemini reference in ${file}`);
    assert.ok(!/sqlalchemy|sqlite/i.test(content), `Found legacy SQL reference in ${file}`);
  }
});
