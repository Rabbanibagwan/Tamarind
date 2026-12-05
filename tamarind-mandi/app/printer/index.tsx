import React, { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Header,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import {
  getEscPosBridge,
  listPrinters,
  printDocument,
  type BtDevice,
} from '../../src/services/printer';
import { colors, common, spacing } from '../../src/theme';
import { nowIsoUtc } from '../../src/utils/businessDate';

export default function PrinterScreen() {
  const router = useRouter();
  const { db } = useDb();
  const [devices, setDevices] = useState<BtDevice[]>([]);
  const [selected, setSelected] = useState<BtDevice | null>(null);
  const [status, setStatus] = useState('checking…');
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const bridge = getEscPosBridge();
    const ok = bridge.isAvailable();
    setAvailable(ok);
    setStatus(ok ? 'Bluetooth bridge ready' : 'Hardware unavailable');
    listPrinters().then(setDevices);
    bridge.getConnectionStatus().then((s) => {
      if (s === 'unavailable') setStatus('Bluetooth ESC/POS hardware unavailable');
    });
  }, []);

  const testPrint = async () => {
    if (!db) return;
    const result = await printDocument(db, {
      documentType: 'test',
      referenceId: `test-${Date.now()}`,
      lines: ['TAMARIND MANDI', 'TEST PRINT', nowIsoUtc()],
      qrPayload: 'TM|TEST|v1',
      deviceAddress: selected?.address,
      deviceName: selected?.name,
      large: true,
      bold: true,
    });
    if (!result.ok) {
      Alert.alert('Print failed', result.error ?? 'Unknown');
    } else {
      Alert.alert('Printed', 'Test page sent');
    }
  };

  const savePreferred = async () => {
    if (!db || !selected) return;
    await db.run(
      `UPDATE printer_settings SET preferred_device_id=?, preferred_device_name=?, updated_at=? WHERE id=1`,
      [selected.id, selected.name, nowIsoUtc()]
    );
    Alert.alert('Preferred printer saved', selected.name);
  };

  return (
    <Screen>
      <Header title="Bluetooth Printer" onBack={() => router.back()} />
      <View style={common.content}>
        <View style={styles.statusBox}>
          <Text style={styles.statusLabel}>Status</Text>
          <Text style={styles.statusValue}>{status}</Text>
          <Text style={styles.meta}>
            {available
              ? 'Paired devices listed below. Direct ESC/POS — no system chooser.'
              : 'Module ready; Android BT Classic hardware not present in this environment. Preview/PDF still work. Retry print when a printer is paired — transactions are never duplicated on retry.'}
          </Text>
        </View>

        <Text style={common.label}>Paired devices</Text>
        <FlatList
          data={devices}
          keyExtractor={(i) => i.id}
          ListEmptyComponent={
            <Text style={styles.meta}>No paired printers found</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.device,
                selected?.id === item.id && styles.deviceOn,
              ]}
              onPress={() => setSelected(item)}
            >
              <Text style={styles.deviceName}>{item.name}</Text>
              <Text style={styles.meta}>{item.address}</Text>
            </Pressable>
          )}
        />

        <PrimaryButton title="Test Print" onPress={testPrint} />
        <View style={{ height: 8 }} />
        <SecondaryButton
          title="Save as Preferred"
          onPress={savePreferred}
          disabled={!selected}
        />
        <View style={{ height: 8 }} />
        <SecondaryButton
          title="Refresh Devices"
          onPress={async () => setDevices(await listPrinters())}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusBox: {
    backgroundColor: colors.bgAlt,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  statusLabel: { color: colors.textMuted, fontWeight: '600' },
  statusValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.accentDark,
    marginVertical: 6,
  },
  meta: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  device: {
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: 8,
  },
  deviceOn: { borderColor: colors.accent, backgroundColor: '#F3E8DC' },
  deviceName: { fontWeight: '700', color: colors.text },
});
