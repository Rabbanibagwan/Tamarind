import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useScreenFocus } from '../../src/hooks/useScreenFocus';
import { EmptyState, Header, Screen } from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import { listBagEntries } from '../../src/db/repositories/bagEntriesRepo';
import type { FarmerBagEntry } from '../../src/types/models';
import { colors, common, spacing } from '../../src/theme';

export default function PendingBagsScreen() {
  const router = useRouter();
  const { db } = useDb();
  const [entries, setEntries] = useState<FarmerBagEntry[]>([]);

  useScreenFocus(
    useCallback(() => {
      if (!db) return;
      listBagEntries(db, { status: 'pending' }).then(setEntries);
    }, [db])
  );

  return (
    <Screen>
      <Header title="Pending / Unsold Bags" onBack={() => router.back()} />
      <View style={common.content}>
        <FlatList
          data={entries}
          keyExtractor={(i) => i.id}
          ListEmptyComponent={<EmptyState message="No pending bags" />}
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              onPress={() => router.push('/create-bill')}
            >
              <Text style={styles.title}>
                {item.businessDate} · #{item.serialNo} · {item.farmerName}
              </Text>
              <Text style={styles.meta}>
                {item.bagCount} bags · Net {item.totalNet} kg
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
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  title: { fontWeight: '700', color: colors.text },
  meta: { color: colors.textMuted, marginTop: 4 },
});
