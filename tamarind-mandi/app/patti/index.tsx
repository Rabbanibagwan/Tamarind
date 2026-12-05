import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useScreenFocus } from '../../src/hooks/useScreenFocus';
import { EmptyState, Header, Screen } from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import { formatInr } from '../../src/billing/money';
import { colors, common, spacing } from '../../src/theme';

export default function PattiRegisterScreen() {
  const router = useRouter();
  const { db, businessDate } = useDb();
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);

  useScreenFocus(
    useCallback(() => {
      if (!db) return;
      db.all(
        `SELECT p.*, f.name as farmer_name, s.sold_rate_per_kg, s.net_weight_kg
         FROM farmer_pattis p
         JOIN farmers f ON f.id = p.farmer_id
         JOIN sale_transactions s ON s.id = p.sale_id
         WHERE p.business_date = ?
         ORDER BY p.created_at DESC`,
        [businessDate]
      ).then(setRows);
    }, [db, businessDate])
  );

  return (
    <Screen>
      <Header title="Farmer Patti Register" onBack={() => router.back()} />
      <View style={common.content}>
        <FlatList
          data={rows}
          keyExtractor={(i) => String(i.id)}
          ListEmptyComponent={<EmptyState message="No pattis for date" />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.title}>{String(item.farmer_name)}</Text>
              <Text style={styles.meta}>
                Net {String(item.net_weight_kg)} kg @{' '}
                {String(item.sold_rate_per_kg)} sold
              </Text>
              <Text style={styles.amount}>
                {formatInr(Number(item.net_payable))} · Paid{' '}
                {formatInr(Number(item.paid_amount))}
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
