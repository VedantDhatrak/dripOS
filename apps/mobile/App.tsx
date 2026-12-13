import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AddItemSheet } from './src/components/AddItemSheet';
import { AmbientBackdrop } from './src/components/AmbientBackdrop';
import { BottomTabBar, type AppTab } from './src/components/BottomTabBar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { DialogProvider } from './src/context/DialogContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { ClosetScreen } from './src/screens/ClosetScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
import { LandingScreen } from './src/screens/LandingScreen';
import { SavedOutfitsScreen } from './src/screens/SavedOutfitsScreen';
import { StylistScreen } from './src/screens/StylistScreen';
import { ThemeProvider } from './src/theme/ThemeProvider';
import { FONT_ASSETS } from './src/theme/typography';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
    },
  },
});

function AppShell() {
  const { isAuthenticated, isRestoring } = useAuth();
  const [authStep, setAuthStep] = useState<'landing' | 'auth'>('landing');
  const [activeTab, setActiveTab] = useState<AppTab>('closet');
  const [addVisible, setAddVisible] = useState(false);

  if (isRestoring) {
    return null;
  }

  if (!isAuthenticated) {
    return authStep === 'landing' ? (
      <LandingScreen onStart={() => setAuthStep('auth')} />
    ) : (
      <AuthScreen onBack={() => setAuthStep('landing')} />
    );
  }

  return (
    <>
      <View style={styles.content}>
        {activeTab === 'closet' && <ClosetScreen />}
        {activeTab === 'stylist' && <StylistScreen />}
        {activeTab === 'saved' && <SavedOutfitsScreen />}
        {activeTab === 'insights' && <InsightsScreen />}
      </View>
      <BottomTabBar
        activeTab={activeTab}
        onSelect={setActiveTab}
        onAddPress={() => setAddVisible(true)}
      />
      <AddItemSheet
        visible={addVisible}
        onClose={() => setAddVisible(false)}
      />
    </>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <DialogProvider>
          <AuthProvider>
            <QueryClientProvider client={queryClient}>
              <AmbientBackdrop>
                <AppShell />
              </AmbientBackdrop>
              <StatusBar style="light" />
            </QueryClientProvider>
          </AuthProvider>
        </DialogProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
  },
});
