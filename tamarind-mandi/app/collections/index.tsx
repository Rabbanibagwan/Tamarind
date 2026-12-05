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
import { listVendors } from '../../src/db/repositories/vendorsRepo';
import {
  createVendorCollection,
  listVendorCollections,
} from '../../src/db/repositories/paymentsRepo';
import type {
  PaymentMethod,
  Vendor,
  VendorCollection,
} from '../../src/types/models';
import { formatInr } from '../../src/billing/money';
import { colors, common, spacing } from '../../src/theme';

const METHODS: PaymentMethod[] = ['cash', 'upi', 'bank', 'other'];

export default function CollectionsScreen() {
  const router = useRouter();
  const { db, businessDate, bump } = useDb();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [collections, setCollections] = useState<VendorCollection[]>([]);
  const [vendorId, setVendorId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!db) return;
    setVendors(await listVendors(db, { activeOnly: true }));
    setCollections(await listVendorCollections(db, { businessDate }));
  }, [db, businessDate]);

  useScreenFocus(
    useCallback(() => {
      load();
    }, [load])
  );

  const save = async () => {
    if (!db || !vendorId || !amount || Number(amount) <= 0) {
      Alert.alert('Select vendor and amount');
      return;
    }
    setSaving(true);
    try {
      await createVendorCollection(db, {
        vendorId,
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
      Alert.alert('Collection saved');
    } catch (e) {
      Alert.alert('Failed', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Header title="Vendor Collections" onBack={() => router.back()} />
      <View style={common.content}>
        <Text style={common.label}>Vendor</Text>
        <FlatList
          horizontal
          data={vendors}
          keyExtractor={(i) => i.id}
          style={{ marginBottom: 12, maxHeight: 48 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => setVendorId(item.id)}
              style={[styles.chip, vendorId === item.id && styles.chipOn]}
            >
              <Text
                style={{
                  color: vendorId === item.id ? colors.white : colors.text,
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
        <PrimaryButton
          title="Post Collection"
          onPress={save}
          loading={saving}
        />

        <Text style={[common.label, { marginTop: 20 }]}>
          Today's collections
        </Text>
        <FlatList
          data={collections}
          keyExtractor={(i) => i.id}
          ListEmptyComponent={<EmptyState message="No collections" />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.title}>{formatInr(item.amount)}</Text>
              <Text style={styles.meta}>{item.method}</Text>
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
