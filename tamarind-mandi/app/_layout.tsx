import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DbProvider } from '../src/hooks/DbContext';
import { colors } from '../src/theme';
import { installEscPosBridge } from '../modules/escpos-bt';

export default function RootLayout() {
  useEffect(() => {
    installEscPosBridge();
  }, []);

  return (
    <SafeAreaProvider>
      <DbProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        />
      </DbProvider>
    </SafeAreaProvider>
  );
}
