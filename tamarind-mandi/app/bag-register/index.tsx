import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useScreenFocus } from '../../src/hooks/useScreenFocus';
import {
  EmptyState,
  Field,
  Header,
  Screen,
} from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import {
  cancelBagEntry,
  listBagEntries,
} from '../../src/db/repositories/bagEntriesRepo';
import type { FarmerBagEntry } from '../../src/types/models';
import { colors, common, spacing } from '../../src/theme';
import { formatBusinessDateDisplay } from '../../src/utils/businessDate';

export default function BagRegisterScreen() {
  const router = useRouter();
  const { db, businessDate, bump } = useDb();
  const [entries, setEntries] = useState<FarmerBagEntry[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!db) return;
    setEntries(
      await listBagEntries(db, { businessDate, search: search || undefined })
    );
  }, [db, businessDate, search]);

  useScreenFocus(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <Screen>
      <Header
        title="Bag Entry Register"
        subtitle={formatBusinessDateDisplay(businessDate)}
        onBack={() => router.back()}
      />
      <View style={common.content}>
        <Field
          label="Search farmer / serial"
          value={search}
          onChangeText={setSearch}
        />
        <FlatList
          data={entries}
          keyExtractor={(i) => i.id}
          ListEmptyComponent={<EmptyState message="No entries" />}
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              onLongPress={() => {
                if (item.status !== 'pending') {
                  Alert.alert(
                    'Cannot cancel freely',
                    'Only pending entries can be cancelled from register'
                  );
                  return;
                }
                Alert.alert('Cancel entry?', `#${item.serialNo}`, [
                  { text: 'No', style: 'cancel' },
                  {
                    text: 'Cancel entry',
                    style: 'destructive',
                    onPress: async () => {
                      if (!db) return;
                      await cancelBagEntry(db, item.id, 'user cancel');
                      bump();
                      load();
                    },
                  },
                ]);
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>
                  #{item.serialNo} · {item.farmerName}
                </Text>
                <Text style={styles.meta}>
                  {item.bagCount} bags · Gross {item.totalGross} · Suit{' '}
                  {item.totalSuit} · Net {item.totalNet}
                </Text>
              </View>
              <Text
                style={{
                  color:
                    item.status === 'pending'
                      ? colors.warning
                      : item.status === 'billed'
                        ? colors.success
                        : colors.danger,
                  fontWeight: '700',
                }}
              >
                {item.status}
              </Text>
            </Pressable>
          )}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  title: { fontWeight: '700', color: colors.text, fontSize: 16 },
  meta: { color: colors.textMuted, marginTop: 4, fontSize: 13 },
});
