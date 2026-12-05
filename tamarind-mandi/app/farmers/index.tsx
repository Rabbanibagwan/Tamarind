import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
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
  SecondaryButton,
} from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import {
  createFarmer,
  getFarmerOutstanding,
  listFarmers,
  updateFarmer,
} from '../../src/db/repositories/farmersRepo';
import type { Farmer } from '../../src/types/models';
import { formatInr } from '../../src/billing/money';
import { colors, common, spacing } from '../../src/theme';

export default function FarmersScreen() {
  const router = useRouter();
  const { db, bump } = useDb();
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [search, setSearch] = useState('');
  const [outstanding, setOutstanding] = useState<Record<string, number>>({});
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Farmer | null>(null);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [village, setVillage] = useState('');
  const [address, setAddress] = useState('');
  const [opening, setOpening] = useState('0');

  const load = useCallback(async () => {
    if (!db) return;
    const list = await listFarmers(db, { search });
    setFarmers(list);
    const map: Record<string, number> = {};
    for (const f of list) {
      map[f.id] = await getFarmerOutstanding(db, f.id);
    }
    setOutstanding(map);
  }, [db, search]);

  useScreenFocus(
    useCallback(() => {
      load();
    }, [load])
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setMobile('');
    setVillage('');
    setAddress('');
    setOpening('0');
    setModal(true);
  };

  const openEdit = (f: Farmer) => {
    setEditing(f);
    setName(f.name);
    setMobile(f.mobile ?? '');
    setVillage(f.village ?? '');
    setAddress(f.address ?? '');
    setOpening(String(f.openingBalance));
    setModal(true);
  };

  const save = async () => {
    if (!db || !name.trim()) {
      Alert.alert('Name required');
      return;
    }
    if (editing) {
      await updateFarmer(db, editing.id, {
        name,
        mobile: mobile || null,
        village: village || null,
        address: address || null,
        openingBalance: Number(opening) || 0,
      });
    } else {
      await createFarmer(db, {
        name,
        mobile: mobile || null,
        village: village || null,
        address: address || null,
        openingBalance: Number(opening) || 0,
      });
    }
    setModal(false);
    bump();
    load();
  };

  return (
    <Screen>
      <Header title="Farmers" onBack={() => router.back()} />
      <View style={common.content}>
        <Field
          label="Search"
          value={search}
          onChangeText={setSearch}
          placeholder="Name, mobile, village"
        />
        <PrimaryButton title="Add Farmer" onPress={openCreate} />
        <FlatList
          style={{ marginTop: 16 }}
          data={farmers}
          keyExtractor={(i) => i.id}
          ListEmptyComponent={<EmptyState message="No farmers yet" />}
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => openEdit(item)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.meta}>
                  {[item.village, item.mobile].filter(Boolean).join(' · ') ||
                    '—'}
                </Text>
                <Text style={styles.meta}>
                  Outstanding: {formatInr(outstanding[item.id] ?? 0)}
                </Text>
              </View>
              <Text
                style={{
                  color:
                    item.status === 'active' ? colors.success : colors.danger,
                }}
              >
                {item.status}
              </Text>
            </Pressable>
          )}
        />
      </View>

      <Modal visible={modal} animationType="slide">
        <Screen>
          <Header
            title={editing ? 'Edit Farmer' : 'New Farmer'}
            onBack={() => setModal(false)}
          />
          <View style={common.content}>
            <Field label="Name" value={name} onChangeText={setName} />
            <Field label="Mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
            <Field label="Village" value={village} onChangeText={setVillage} />
            <Field label="Address" value={address} onChangeText={setAddress} />
            <Field
              label="Opening balance"
              value={opening}
              onChangeText={setOpening}
              keyboardType="decimal-pad"
            />
            {editing ? (
              <SecondaryButton
                title={
                  editing.status === 'active' ? 'Mark Inactive' : 'Mark Active'
                }
                onPress={async () => {
                  if (!db) return;
                  await updateFarmer(db, editing.id, {
                    status: editing.status === 'active' ? 'inactive' : 'active',
                  });
                  setModal(false);
                  load();
                }}
              />
            ) : null}
            <View style={{ height: 12 }} />
            <PrimaryButton title="Save" onPress={save} />
          </View>
        </Screen>
      </Modal>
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
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { color: colors.textMuted, marginTop: 2, fontSize: 13 },
});
