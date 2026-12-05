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
  createVendor,
  getVendorOutstanding,
  listVendors,
  updateVendor,
} from '../../src/db/repositories/vendorsRepo';
import type { Vendor } from '../../src/types/models';
import { formatInr } from '../../src/billing/money';
import { colors, common, spacing } from '../../src/theme';

export default function VendorsScreen() {
  const router = useRouter();
  const { db, bump } = useDb();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [search, setSearch] = useState('');
  const [outstanding, setOutstanding] = useState<Record<string, number>>({});
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [opening, setOpening] = useState('0');

  const load = useCallback(async () => {
    if (!db) return;
    const list = await listVendors(db, { search });
    setVendors(list);
    const map: Record<string, number> = {};
    for (const v of list) {
      map[v.id] = await getVendorOutstanding(db, v.id);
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
    setAddress('');
    setOpening('0');
    setModal(true);
  };

  const openEdit = (v: Vendor) => {
    setEditing(v);
    setName(v.name);
    setMobile(v.mobile ?? '');
    setAddress(v.address ?? '');
    setOpening(String(v.openingBalance));
    setModal(true);
  };

  const save = async () => {
    if (!db || !name.trim()) {
      Alert.alert('Name required');
      return;
    }
    if (editing) {
      await updateVendor(db, editing.id, {
        name,
        mobile: mobile || null,
        address: address || null,
        openingBalance: Number(opening) || 0,
      });
    } else {
      await createVendor(db, {
        name,
        mobile: mobile || null,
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
      <Header title="Vendors" onBack={() => router.back()} />
      <View style={common.content}>
        <Field
          label="Search"
          value={search}
          onChangeText={setSearch}
          placeholder="Name or mobile"
        />
        <PrimaryButton title="Add Vendor" onPress={openCreate} />
        <FlatList
          style={{ marginTop: 16 }}
          data={vendors}
          keyExtractor={(i) => i.id}
          ListEmptyComponent={<EmptyState message="No vendors yet" />}
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => openEdit(item)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.meta}>{item.mobile || '—'}</Text>
                <Text style={styles.meta}>
                  Receivable: {formatInr(outstanding[item.id] ?? 0)}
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
            title={editing ? 'Edit Vendor' : 'New Vendor'}
            onBack={() => setModal(false)}
          />
          <View style={common.content}>
            <Field label="Name" value={name} onChangeText={setName} />
            <Field label="Mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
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
                  await updateVendor(db, editing.id, {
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
