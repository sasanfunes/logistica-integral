import { StatusBar } from 'expo-status-bar';
import type * as React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

// High contrast and large type: mid-range phones used one-handed under direct sun (SPEC §10).
// Colors from the Logística Integral design system (deep blue surface, yellow accent).
export function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            Logística Integral
          </Text>
          <Text style={styles.subtitle}>App del chofer</Text>
        </View>
        <View style={styles.body}>
          <Text style={styles.message}>Hoy no tienes viajes asignados.</Text>
          <Text style={styles.hint}>
            Tu plan del día aparecerá aquí cuando el gerente lo publique.
          </Text>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: {
    backgroundColor: '#0a1c42',
    paddingHorizontal: 20,
    paddingVertical: 24,
    borderBottomWidth: 4,
    borderBottomColor: '#ffb81c',
  },
  title: { color: '#ffffff', fontSize: 26, fontWeight: '700' },
  subtitle: { color: '#d8e0ee', fontSize: 18, marginTop: 4 },
  body: { flex: 1, padding: 20, gap: 12 },
  message: { color: '#0a1c42', fontSize: 22, fontWeight: '700' },
  hint: { color: '#4a5568', fontSize: 18 },
});
