import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useScreenFocus } from '../../src/hooks/useScreenFocus';
import { EmptyState, Header, Screen } from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import { formatInr } from '../../src/billing/money';
import { colors, common, spacing } from '../../src/theme';

export default function VendorBillsScreen() {
  const router = useRouter();
  const { db, businessDate } = useDb();
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);

  useScreenFocus(
    useCallback(() => {
      if (!db) return;
      db.all(
        `SELECT b.*, v.name as vendor_name, s.sold_value, s.commission, s.cess
         FROM vendor_bills b
         JOIN vendors v ON v.id = b.vendor_id
         JOIN sale_transactions s ON s.id = b.sale_id
         WHERE b.business_date = ?
         ORDER BY b.created_at DESC`,
        [businessDate]
      ).then(setRows);
    }, [db, businessDate])
  );

  return (
    <Screen>
      <Header title="Vendor Bills" onBack={() => router.back()} />
      <View style={common.content}>
        <FlatList
          data={rows}
          keyExtractor={(i) => String(i.id)}
          ListEmptyComponent={<EmptyState message="No vendor bills" />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.title}>{String(item.vendor_name)}</Text>
              <Text style={styles.meta}>
                Sold {formatInr(Number(item.sold_value))} + Comm{' '}
                {formatInr(Number(item.commission))} + Cess{' '}
                {formatInr(Number(item.cess))}
              </Text>
              <Text style={styles.amount}>
                {formatInr(Number(item.total_receivable))} · Collected{' '}
                {formatInr(Number(item.collected_amount))}
              </Text>
            </View>
          )}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  title: { fontWeight: '700', color: colors.text },
  meta: { color: colors.textMuted, marginTop: 4 },
  amount: {
    marginTop: 6,
    fontWeight: '700',
    color: colors.accentDark,
    fontSize: 16,
  },
});
