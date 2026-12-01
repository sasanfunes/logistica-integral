import { StatusBar } from 'expo-status-bar';
import type * as React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

// High contrast and large type: mid-range phones used one-handed under direct sun (SPEC §10).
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
          <Text style={styles.message}>Hoy no tiene viajes asignados.</Text>
          <Text style={styles.hint}>
            Su plan del día aparecerá aquí cuando el gerente lo publique.
          </Text>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: { backgroundColor: '#1e3a8a', paddingHorizontal: 20, paddingVertical: 24 },
  title: { color: '#ffffff', fontSize: 26, fontWeight: '700' },
  subtitle: { color: '#dbeafe', fontSize: 18, marginTop: 4 },
  body: { flex: 1, padding: 20, gap: 12 },
  message: { color: '#111827', fontSize: 22, fontWeight: '600' },
  hint: { color: '#374151', fontSize: 18 },
});
