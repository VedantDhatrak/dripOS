import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AmbientBackdrop } from './src/components/AmbientBackdrop';
import { BottomTabBar, type AppTab } from './src/components/BottomTabBar';
import { ClosetScreen } from './src/screens/ClosetScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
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

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('closet');
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AmbientBackdrop>
            <View style={styles.content}>
              {activeTab === 'closet' && <ClosetScreen />}
              {activeTab === 'stylist' && <StylistScreen />}
              {activeTab === 'saved' && <SavedOutfitsScreen />}
              {activeTab === 'insights' && <InsightsScreen />}
            </View>
            <BottomTabBar activeTab={activeTab} onSelect={setActiveTab} />
          </AmbientBackdrop>
          <StatusBar style="light" />
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
  },
});
