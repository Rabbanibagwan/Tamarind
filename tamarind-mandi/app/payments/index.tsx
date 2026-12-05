import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useScreenFocus } from '../../src/hooks/useScreenFocus';
import {
  EmptyState,
  Field,
  Header,
  PrimaryButton,
  Screen,
} from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import { listFarmers } from '../../src/db/repositories/farmersRepo';
import {
  createFarmerPayment,
  listFarmerPayments,
} from '../../src/db/repositories/paymentsRepo';
import type { Farmer, FarmerPayment, PaymentMethod } from '../../src/types/models';
import { formatInr } from '../../src/billing/money';
import { colors, common, spacing } from '../../src/theme';

const METHODS: PaymentMethod[] = ['cash', 'upi', 'bank', 'other'];

export default function PaymentsScreen() {
  const router = useRouter();
  const { db, businessDate, bump } = useDb();
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [payments, setPayments] = useState<FarmerPayment[]>([]);
  const [farmerId, setFarmerId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!db) return;
    setFarmers(await listFarmers(db, { activeOnly: true }));
    setPayments(await listFarmerPayments(db, { businessDate }));
  }, [db, businessDate]);

  useScreenFocus(
    useCallback(() => {
      load();
    }, [load])
  );

  const save = async () => {
    if (!db || !farmerId || !amount || Number(amount) <= 0) {
      Alert.alert('Select farmer and amount');
      return;
    }
    setSaving(true);
    try {
      await createFarmerPayment(db, {
        farmerId,
        businessDate,
        amount: Number(amount),
        method,
        reference: reference || null,
        notes: notes || null,
      });
      bump();
      setAmount('');
      setReference('');
      setNotes('');
      load();
      Alert.alert('Payment saved');
    } catch (e) {
      Alert.alert('Failed', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Header title="Farmer Payments" onBack={() => router.back()} />
      <View style={common.content}>
        <Text style={common.label}>Farmer</Text>
        <FlatList
          horizontal
          data={farmers}
          keyExtractor={(i) => i.id}
          style={{ marginBottom: 12, maxHeight: 48 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => setFarmerId(item.id)}
              style={[
                styles.chip,
                farmerId === item.id && styles.chipOn,
              ]}
            >
              <Text
                style={{
                  color: farmerId === item.id ? colors.white : colors.text,
                }}
              >
                {item.name}
              </Text>
            </Pressable>
          )}
        />
        <Field
          label="Amount"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
        />
        <Text style={common.label}>Method</Text>
        <View style={styles.methods}>
          {METHODS.map((m) => (
            <Pressable
              key={m}
              onPress={() => setMethod(m)}
              style={[styles.chip, method === m && styles.chipOn]}
            >
              <Text
                style={{
                  color: method === m ? colors.white : colors.text,
                  textTransform: 'uppercase',
                }}
              >
                {m}
              </Text>
            </Pressable>
          ))}
        </View>
        <Field label="Reference" value={reference} onChangeText={setReference} />
        <Field label="Notes" value={notes} onChangeText={setNotes} />
        <PrimaryButton title="Post Payment" onPress={save} loading={saving} />

        <Text style={[common.label, { marginTop: 20 }]}>Today's payments</Text>
        <FlatList
          data={payments}
          keyExtractor={(i) => i.id}
          ListEmptyComponent={<EmptyState message="No payments" />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.title}>{formatInr(item.amount)}</Text>
              <Text style={styles.meta}>
                {item.method}
                {item.reference ? ` · ${item.reference}` : ''}
              </Text>
            </View>
          )}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginRight: 8,
  },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  methods: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 },
  row: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  title: { fontWeight: '700', color: colors.text },
  meta: { color: colors.textMuted, marginTop: 2 },
});
