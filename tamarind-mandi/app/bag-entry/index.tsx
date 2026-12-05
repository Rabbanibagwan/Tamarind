import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import {
  Field,
  Header,
  LiveTotals,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import { listFarmers, createFarmer } from '../../src/db/repositories/farmersRepo';
import {
  createBagEntry,
  nextSerialNo,
} from '../../src/db/repositories/bagEntriesRepo';
import { getBillingSettings } from '../../src/db/repositories/settingsRepo';
import {
  calculateEntrySuitTotals,
  formatWeightSlipLine,
} from '../../src/billing/suit';
import {
  buildBagSlipLines,
  printDocument,
  wrapWeightLine,
} from '../../src/services/printer';
import type { Farmer } from '../../src/types/models';
import { colors, common, spacing } from '../../src/theme';
import { formatBusinessDateDisplay } from '../../src/utils/businessDate';

export default function BagEntryScreen() {
  const router = useRouter();
  const { db, businessDate, bump } = useDb();
  const [serialNo, setSerialNo] = useState('');
  const [bagCount, setBagCount] = useState('1');
  const [farmerQuery, setFarmerQuery] = useState('');
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [selectedFarmer, setSelectedFarmer] = useState<Farmer | null>(null);
  const [showFarmerList, setShowFarmerList] = useState(false);
  const [bhada, setBhada] = useState('0');
  const [weights, setWeights] = useState<string[]>(['']);
  const [saving, setSaving] = useState(false);
  const [savedQr, setSavedQr] = useState<string | null>(null);
  const [savedSlip, setSavedSlip] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  type InputRef = React.ElementRef<typeof TextInput>;
  const serialRef = useRef<InputRef>(null);
  const bagsRef = useRef<InputRef>(null);
  const farmerRef = useRef<InputRef>(null);
  const bhadaRef = useRef<InputRef>(null);
  const weightRefs = useRef<(InputRef | null)[]>([]);

  useEffect(() => {
    if (!db) return;
    (async () => {
      const next = await nextSerialNo(db, businessDate);
      setSerialNo(String(next));
      const settings = await getBillingSettings(db);
      setBhada(String(settings.defaultBhada));
      serialRef.current?.focus();
    })();
  }, [db, businessDate]);

  useEffect(() => {
    if (!db) return;
    const t = setTimeout(async () => {
      const list = await listFarmers(db, {
        search: farmerQuery,
        activeOnly: true,
      });
      setFarmers(list);
    }, 150);
    return () => clearTimeout(t);
  }, [db, farmerQuery]);

  useEffect(() => {
    const n = Math.max(1, Number(bagCount) || 1);
    setWeights((prev) => {
      const next = [...prev];
      while (next.length < n) next.push('');
      return next.slice(0, n);
    });
  }, [bagCount]);

  const parsedWeights = useMemo(
    () =>
      weights
        .map((w) => Number(w))
        .filter((n) => Number.isFinite(n) && n > 0),
    [weights]
  );

  const liveTotals = useMemo(() => {
    if (parsedWeights.length === 0) {
      return { totalGross: 0, totalSuit: 0, totalNet: 0 };
    }
    try {
      return calculateEntrySuitTotals(parsedWeights);
    } catch {
      return { totalGross: 0, totalSuit: 0, totalNet: 0 };
    }
  }, [parsedWeights]);

  const selectFarmer = (f: Farmer) => {
    setSelectedFarmer(f);
    setFarmerQuery(f.name);
    setShowFarmerList(false);
    bhadaRef.current?.focus();
  };

  const createFarmerQuick = async () => {
    if (!db || !farmerQuery.trim()) return;
    const f = await createFarmer(db, { name: farmerQuery.trim() });
    bump();
    selectFarmer(f);
  };

  const validate = (): string | null => {
    if (!serialNo || Number(serialNo) <= 0) return 'Enter serial number';
    if (!selectedFarmer) return 'Select or create a farmer';
    const n = Number(bagCount);
    if (!n || n < 1) return 'Enter number of bags';
    if (weights.some((w) => !w || Number(w) <= 0)) {
      return 'Enter all bag weights';
    }
    try {
      calculateEntrySuitTotals(weights.map(Number));
    } catch (e) {
      return e instanceof Error ? e.message : 'Invalid weights';
    }
    return null;
  };

  const doSave = async (andPrint: boolean) => {
    if (!db || submitting) return;
    const err = validate();
    if (err) {
      Alert.alert('Check entry', err);
      return;
    }
    setSubmitting(true);
    setSaving(true);
    try {
      const entry = await createBagEntry(db, {
        businessDate,
        serialNo: Number(serialNo),
        farmerId: selectedFarmer!.id,
        bagCount: Number(bagCount),
        bhada: Number(bhada) || 0,
        weights: weights.map(Number),
      });
      bump();
      const slip = formatWeightSlipLine({
        bags: entry.weights!.map((w) => ({
          weight: w.weightKg,
          suit: w.suitKg,
          net: w.netKg,
        })),
        totalGross: entry.totalGross,
        totalSuit: entry.totalSuit,
        totalNet: entry.totalNet,
      });
      setSavedQr(entry.qrId);
      setSavedSlip(slip);

      if (andPrint) {
        const lines = [
          ...buildBagSlipLines({
            serialNo: entry.serialNo,
            bagCount: entry.bagCount,
            farmerShort: selectedFarmer!.name.slice(0, 8).toUpperCase(),
            weightLine: '',
          }),
          ...wrapWeightLine(slip).map((l) => l.padStart(Math.min(32, l.length + 4))),
        ];
        const result = await printDocument(db, {
          documentType: 'bag_slip',
          referenceId: entry.id,
          lines,
          qrPayload: entry.qrId,
          large: true,
          bold: true,
        });
        if (!result.ok) {
          Alert.alert('Saved — print unavailable', result.error ?? 'Print failed');
        } else {
          Alert.alert('Saved & printed', `Serial ${entry.serialNo}`);
        }
      } else {
        Alert.alert('Saved', `Serial ${entry.serialNo} · Net ${entry.totalNet}`);
      }
    } catch (e) {
      Alert.alert('Save failed', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <Header
        title="Farmer Bag Entry"
        subtitle={formatBusinessDateDisplay(businessDate)}
        onBack={() => router.back()}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={common.content}
          keyboardShouldPersistTaps="handled"
        >
          <Field
            label="1. Serial No."
            ref={serialRef}
            value={serialNo}
            onChangeText={setSerialNo}
            keyboardType="number-pad"
            returnKeyType="next"
            onSubmitEditing={() => bagsRef.current?.focus()}
          />
          <Field
            label="2. Number of bags"
            ref={bagsRef}
            value={bagCount}
            onChangeText={setBagCount}
            keyboardType="number-pad"
            returnKeyType="next"
            onSubmitEditing={() => farmerRef.current?.focus()}
          />

          <Text style={common.label}>3. Farmer name</Text>
          <TextInput
            ref={farmerRef}
            style={common.input}
            value={farmerQuery}
            onChangeText={(t) => {
              setFarmerQuery(t);
              setSelectedFarmer(null);
              setShowFarmerList(true);
            }}
            onFocus={() => setShowFarmerList(true)}
            placeholder="Search or type new name"
            placeholderTextColor={colors.accentSoft}
            returnKeyType="next"
            onSubmitEditing={() => {
              if (farmers[0]) selectFarmer(farmers[0]);
              else createFarmerQuick();
            }}
          />
          {showFarmerList && farmerQuery.length > 0 && !selectedFarmer ? (
            <View style={styles.dropdown}>
              <FlatList
                keyboardShouldPersistTaps="handled"
                data={farmers.slice(0, 8)}
                keyExtractor={(i) => i.id}
                ListHeaderComponent={
                  farmers.every(
                    (f) => f.name.toLowerCase() !== farmerQuery.trim().toLowerCase()
                  )
                    ? () => (
                        <Pressable
                          style={styles.dropItem}
                          onPress={createFarmerQuick}
                        >
                          <Text
                            style={{ color: colors.accent, fontWeight: '700' }}
                          >
                            + Create “{farmerQuery.trim()}”
                          </Text>
                        </Pressable>
                      )
                    : undefined
                }
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.dropItem}
                    onPress={() => selectFarmer(item)}
                  >
                    <Text style={{ color: colors.text, fontSize: 16 }}>
                      {item.name}
                      {item.village ? ` · ${item.village}` : ''}
                    </Text>
                  </Pressable>
                )}
                nestedScrollEnabled
                style={{ maxHeight: 200 }}
              />
            </View>
          ) : null}

          <Field
            label="4. Vehicle rent / Bhada"
            ref={bhadaRef}
            value={bhada}
            onChangeText={setBhada}
            keyboardType="decimal-pad"
            returnKeyType="next"
            onSubmitEditing={() => weightRefs.current[0]?.focus()}
          />

          <Text style={[common.label, { marginTop: 8 }]}>
            5. Individual bag weights (kg)
          </Text>
          {weights.map((w, idx) => (
            <TextInput
              key={idx}
              ref={(r) => {
                weightRefs.current[idx] = r;
              }}
              style={[common.input, { marginBottom: 8 }]}
              value={w}
              onChangeText={(t) => {
                const next = [...weights];
                next[idx] = t;
                setWeights(next);
              }}
              keyboardType="decimal-pad"
              placeholder={`Bag ${idx + 1} weight`}
              placeholderTextColor={colors.accentSoft}
              returnKeyType={idx === weights.length - 1 ? 'done' : 'next'}
              onSubmitEditing={() => {
                if (idx < weights.length - 1) {
                  weightRefs.current[idx + 1]?.focus();
                } else if (!submitting) {
                  doSave(false);
                }
              }}
            />
          ))}

          <LiveTotals
            gross={liveTotals.totalGross}
            suit={liveTotals.totalSuit}
            net={liveTotals.totalNet}
          />

          <PrimaryButton
            title="SAVE"
            onPress={() => doSave(false)}
            loading={saving}
            disabled={submitting}
          />
          <View style={{ height: 10 }} />
          <SecondaryButton
            title="SAVE & PRINT"
            onPress={() => doSave(true)}
            disabled={submitting}
          />
          <View style={{ height: 10 }} />
          <SecondaryButton title="CANCEL" onPress={() => router.back()} />

          {savedQr && savedSlip ? (
            <View style={styles.preview}>
              <Text style={styles.previewTitle}>Thermal slip preview</Text>
              <Text style={styles.slipLine}>
                {serialNo}/{bagCount}{' '}
                {(selectedFarmer?.name ?? '').slice(0, 8).toUpperCase()}
              </Text>
              <Text style={styles.slipLine}>{savedSlip}</Text>
              <View style={{ alignItems: 'center', marginTop: 12 }}>
                <QRCode value={savedQr} size={160} />
                <Text style={styles.qrId}>{savedQr}</Text>
              </View>
              <PrimaryButton
                title="Done — New Entry"
                onPress={async () => {
                  if (!db) return;
                  setSavedQr(null);
                  setSavedSlip(null);
                  setSelectedFarmer(null);
                  setFarmerQuery('');
                  setBagCount('1');
                  setWeights(['']);
                  const next = await nextSerialNo(db, businessDate);
                  setSerialNo(String(next));
                  serialRef.current?.focus();
                }}
              />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dropdown: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    marginBottom: spacing.md,
    marginTop: -4,
  },
  dropItem: {
    padding: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  preview: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewTitle: {
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 12,
  },
  slipLine: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    color: colors.text,
    marginVertical: 4,
  },
  qrId: {
    marginTop: 8,
    marginBottom: 16,
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
