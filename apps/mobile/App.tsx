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
import { PreferencesProvider } from './src/context/PreferencesContext';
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
  const [scrollTopSignals, setScrollTopSignals] = useState<Record<AppTab, number>>({
    closet: 0,
    stylist: 0,
    saved: 0,
    insights: 0,
  });

  const handleSelectTab = (tab: AppTab) => {
    if (tab === activeTab) {
      setScrollTopSignals((prev) => ({ ...prev, [tab]: prev[tab] + 1 }));
    } else {
      setActiveTab(tab);
    }
  };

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
        {activeTab === 'closet' && (
          <ClosetScreen scrollToTopTrigger={scrollTopSignals.closet} />
        )}
        {activeTab === 'stylist' && (
          <StylistScreen scrollToTopTrigger={scrollTopSignals.stylist} />
        )}
        {activeTab === 'saved' && (
          <SavedOutfitsScreen scrollToTopTrigger={scrollTopSignals.saved} />
        )}
        {activeTab === 'insights' && (
          <InsightsScreen scrollToTopTrigger={scrollTopSignals.insights} />
        )}
      </View>
      <BottomTabBar
        activeTab={activeTab}
        onSelect={handleSelectTab}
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
        <PreferencesProvider>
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
        </PreferencesProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
  },
});
