import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomTabBar, type AppTab } from './src/components/BottomTabBar';
import { ClosetScreen } from './src/screens/ClosetScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
import { SavedOutfitsScreen } from './src/screens/SavedOutfitsScreen';
import { StylistScreen } from './src/screens/StylistScreen';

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

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <View style={styles.root}>
          <View style={styles.content}>
            {activeTab === 'closet' && <ClosetScreen />}
            {activeTab === 'stylist' && <StylistScreen />}
            {activeTab === 'saved' && <SavedOutfitsScreen />}
            {activeTab === 'insights' && <InsightsScreen />}
          </View>
          <BottomTabBar activeTab={activeTab} onSelect={setActiveTab} />
        </View>
        <StatusBar style="light" />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0A0A0D',
  },
  content: {
    flex: 1,
  },
});
