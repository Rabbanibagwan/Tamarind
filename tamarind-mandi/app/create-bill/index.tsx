import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import {
  Field,
  Header,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import {
  findEntryByDateSerial,
  getEntryByQrId,
  listBagEntries,
} from '../../src/db/repositories/bagEntriesRepo';
import { listVendors, createVendor } from '../../src/db/repositories/vendorsRepo';
import {
  createSaleFromEntry,
  getPattiBySaleId,
  getSaleByBagEntryId,
  getVendorBillBySaleId,
} from '../../src/db/repositories/salesRepo';
import { calculateFarmerPatti } from '../../src/billing/farmerPatti';
import { calculateVendorBill } from '../../src/billing/vendorBill';
import { getBillingSettings } from '../../src/db/repositories/settingsRepo';
import {
  farmerPattiHtml,
  shareHtmlAsPdf,
  vendorBillHtml,
} from '../../src/services/pdf';
import { printDocument } from '../../src/services/printer';
import { parseQrPayload } from '../../src/utils/id';
import type { FarmerBagEntry, Vendor } from '../../src/types/models';
import { formatInr } from '../../src/billing/money';
import { colors, common, spacing } from '../../src/theme';
import { formatBusinessDateDisplay } from '../../src/utils/businessDate';

export default function CreateBillScreen() {
  const router = useRouter();
  const { db, businessDate, bump } = useDb();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [entry, setEntry] = useState<FarmerBagEntry | null>(null);
  const [searchSerial, setSearchSerial] = useState('');
  const [pending, setPending] = useState<FarmerBagEntry[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [vendorQuery, setVendorQuery] = useState('');
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [soldRate, setSoldRate] = useState('200');
  const [bhada, setBhada] = useState('0');
  const [hamali, setHamali] = useState('');
  const [stationery, setStationery] = useState('');
  const [alreadyBilledSaleId, setAlreadyBilledSaleId] = useState<string | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [lastSaleId, setLastSaleId] = useState<string | null>(null);

  const loadPending = useCallback(async () => {
    if (!db) return;
    const list = await listBagEntries(db, {
      status: 'pending',
      businessDate,
    });
    setPending(list);
    const v = await listVendors(db, { activeOnly: true, search: vendorQuery });
    setVendors(v);
  }, [db, businessDate, vendorQuery]);

  useEffect(() => {
    loadPending();
  }, [loadPending]);

  const loadEntry = async (e: FarmerBagEntry) => {
    if (!db) return;
    setEntry(e);
    setBhada(String(e.bhada));
    setScanning(false);
    const settings = await getBillingSettings(db);
    setHamali(String(settings.hamaliPerBag * e.bagCount));
    setStationery(String(settings.stationeryFlat));
    if (e.status === 'billed' || e.saleId) {
      const sale = await getSaleByBagEntryId(db, e.id);
      if (sale) {
        setAlreadyBilledSaleId(sale.id);
        setLastSaleId(sale.id);
        setSoldRate(String(sale.soldRatePerKg));
        Alert.alert(
          'Already billed',
          'This entry is already billed. You can reprint the Patti / Vendor Bill.'
        );
      }
    } else {
      setAlreadyBilledSaleId(null);
      setLastSaleId(null);
    }
  };

  const onScan = async (data: string) => {
    if (!db) return;
    const parsed = parseQrPayload(data);
    const found = await getEntryByQrId(db, parsed.qrId);
    if (!found) {
      Alert.alert('QR not found', data);
      return;
    }
    await loadEntry(found);
  };

  const searchManual = async () => {
    if (!db) return;
    const serial = Number(searchSerial);
    if (!serial) {
      Alert.alert('Enter serial');
      return;
    }
    const found = await findEntryByDateSerial(db, businessDate, serial);
    if (!found) {
      Alert.alert('Not found', `No entry #${serial} on ${businessDate}`);
      return;
    }
    await loadEntry(found);
  };

  const preview = useMemo(() => {
    if (!entry || !soldRate) return null;
    try {
      const patti = calculateFarmerPatti({
        netWeightKg: entry.totalNet,
        soldRatePerKg: Number(soldRate),
        bagCount: entry.bagCount,
        bhada: Number(bhada) || 0,
        hamaliOverride: hamali === '' ? undefined : Number(hamali),
        stationeryOverride:
          stationery === '' ? undefined : Number(stationery),
      });
      const vendor = calculateVendorBill({
        netWeightKg: entry.totalNet,
        soldRatePerKg: Number(soldRate),
      });
      return { patti, vendor };
    } catch {
      return null;
    }
  }, [entry, soldRate, bhada, hamali, stationery]);

  const saveBill = async () => {
    if (!db || !entry || !selectedVendor) {
      Alert.alert('Select vendor and entry');
      return;
    }
    if (alreadyBilledSaleId) {
      Alert.alert('Already billed', 'Use reprint instead');
      return;
    }
    setSaving(true);
    try {
      const result = await createSaleFromEntry(db, {
        bagEntryId: entry.id,
        vendorId: selectedVendor.id,
        soldRatePerKg: Number(soldRate),
        bhada: Number(bhada) || 0,
        hamali: hamali === '' ? undefined : Number(hamali),
        stationery: stationery === '' ? undefined : Number(stationery),
        businessDate,
      });
      bump();
      setLastSaleId(result.sale.id);
      if (result.alreadyBilled) {
        setAlreadyBilledSaleId(result.sale.id);
        Alert.alert('Already billed', 'Showing existing sale');
      } else {
        setAlreadyBilledSaleId(result.sale.id);
        Alert.alert(
          'Sale saved',
          `Farmer Patti ${formatInr(result.sale.farmerNetPayable)}\nVendor ${formatInr(result.sale.vendorTotal)}`
        );
      }
    } catch (e) {
      Alert.alert('Billing failed', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const sharePattiPdf = async () => {
    if (!db || !lastSaleId) return;
    const patti = (await getPattiBySaleId(db, lastSaleId)) as Record<
      string,
      unknown
    > | null;
    if (!patti) return;
    const settings = await getBillingSettings(db);
    const html = farmerPattiHtml({
      businessName: settings.businessName,
      businessDate: String(patti.business_date),
      farmerName: String(patti.farmer_name),
      serialNo: Number(patti.serial_no),
      netWeight: Number(patti.net_weight_kg),
      farmerRate: Number(patti.farmer_rate_per_kg),
      gross: Number(patti.farmer_gross),
      hamali: Number(patti.hamali),
      bhada: Number(patti.bhada),
      stationery: Number(patti.stationery),
      netPayable: Number(patti.net_payable),
    });
    await shareHtmlAsPdf(html, `patti-${lastSaleId}.pdf`);
  };

  const shareVendorPdf = async () => {
    if (!db || !lastSaleId) return;
    const bill = (await getVendorBillBySaleId(db, lastSaleId)) as Record<
      string,
      unknown
    > | null;
    if (!bill) return;
    const settings = await getBillingSettings(db);
    const html = vendorBillHtml({
      businessName: settings.businessName,
      businessDate: String(bill.business_date),
      vendorName: String(bill.vendor_name),
      serialNo: Number(bill.serial_no),
      netWeight: Number(bill.net_weight_kg),
      soldRate: Number(bill.sold_rate_per_kg),
      soldValue: Number(bill.sold_value),
      commission: Number(bill.commission),
      cess: Number(bill.cess),
      total: Number(bill.total_receivable),
    });
    await shareHtmlAsPdf(html, `vendor-${lastSaleId}.pdf`);
  };

  const reprint = async () => {
    if (!db || !lastSaleId || !entry) return;
    const patti = (await getPattiBySaleId(db, lastSaleId)) as Record<
      string,
      unknown
    > | null;
    if (!patti) return;
    const result = await printDocument(db, {
      documentType: 'farmer_patti',
      referenceId: lastSaleId,
      lines: [
        'FARMER PATTI',
        String(patti.farmer_name),
        `Net ${patti.net_weight_kg} × ${patti.farmer_rate_per_kg}`,
        `Payable ${patti.net_payable}`,
      ],
      large: true,
      bold: true,
    });
    if (!result.ok) Alert.alert('Print', result.error ?? 'Failed');
  };

  return (
    <Screen>
      <Header
        title="Create Farmer Bill / Patti"
        subtitle={formatBusinessDateDisplay(businessDate)}
        onBack={() => router.back()}
      />
      <ScrollView
        contentContainerStyle={common.content}
        keyboardShouldPersistTaps="handled"
      >
        {!scanning ? (
          <>
            <PrimaryButton
              title="Scan QR"
              onPress={async () => {
                if (!permission?.granted) {
                  const res = await requestPermission();
                  if (!res.granted) {
                    Alert.alert('Camera permission required');
                    return;
                  }
                }
                setScanning(true);
              }}
            />
            <View style={{ height: 12 }} />
            <Field
              label="Manual serial (today)"
              value={searchSerial}
              onChangeText={setSearchSerial}
              keyboardType="number-pad"
            />
            <SecondaryButton title="Search by Serial" onPress={searchManual} />

            <Text style={styles.section}>Pending bags</Text>
            {pending.map((p) => (
              <Pressable
                key={p.id}
                style={styles.pending}
                onPress={() => loadEntry(p)}
              >
                <Text style={styles.pendingTitle}>
                  #{p.serialNo} · {p.farmerName} · {p.bagCount} bags
                </Text>
                <Text style={styles.pendingMeta}>
                  Net {p.totalNet} kg · Bhada {formatInr(p.bhada)}
                </Text>
              </Pressable>
            ))}
          </>
        ) : (
          <View style={styles.cameraWrap}>
            <CameraView
              style={styles.camera}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => onScan(data)}
            />
            <SecondaryButton title="Cancel Scan" onPress={() => setScanning(false)} />
          </View>
        )}

        {entry ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Entry #{entry.serialNo} · {entry.farmerName}
            </Text>
            <Text style={styles.meta}>
              Gross {entry.totalGross} − Suit {entry.totalSuit} = Net{' '}
              {entry.totalNet} kg
            </Text>
            <Text style={styles.meta}>QR: {entry.qrId}</Text>
            <Text style={styles.meta}>Status: {entry.status}</Text>

            <Field
              label="Sold rate / kg"
              value={soldRate}
              onChangeText={setSoldRate}
              keyboardType="decimal-pad"
              editable={!alreadyBilledSaleId}
            />
            <Text style={common.label}>Vendor</Text>
            <Field
              label=""
              value={vendorQuery}
              onChangeText={(t) => {
                setVendorQuery(t);
                setSelectedVendor(null);
              }}
              placeholder="Search vendor"
              editable={!alreadyBilledSaleId}
            />
            {!selectedVendor && !alreadyBilledSaleId ? (
              <FlatList
                data={vendors.slice(0, 6)}
                keyExtractor={(i) => i.id}
                scrollEnabled={false}
                ListHeaderComponent={
                  vendorQuery.trim()
                    ? () => (
                        <Pressable
                          style={styles.dropItem}
                          onPress={async () => {
                            if (!db) return;
                            const v = await createVendor(db, {
                              name: vendorQuery.trim(),
                            });
                            setSelectedVendor(v);
                            setVendorQuery(v.name);
                            bump();
                          }}
                        >
                          <Text
                            style={{ color: colors.accent, fontWeight: '700' }}
                          >
                            + Create “{vendorQuery.trim()}”
                          </Text>
                        </Pressable>
                      )
                    : undefined
                }
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.dropItem}
                    onPress={() => {
                      setSelectedVendor(item);
                      setVendorQuery(item.name);
                    }}
                  >
                    <Text>{item.name}</Text>
                  </Pressable>
                )}
              />
            ) : null}
            {selectedVendor ? (
              <Text style={{ color: colors.success, marginBottom: 8 }}>
                Selected: {selectedVendor.name}
              </Text>
            ) : null}

            <Field
              label="Bhada"
              value={bhada}
              onChangeText={setBhada}
              keyboardType="decimal-pad"
              editable={!alreadyBilledSaleId}
            />
            <Field
              label="Hamali"
              value={hamali}
              onChangeText={setHamali}
              keyboardType="decimal-pad"
              editable={!alreadyBilledSaleId}
            />
            <Field
              label="Stationery"
              value={stationery}
              onChangeText={setStationery}
              keyboardType="decimal-pad"
              editable={!alreadyBilledSaleId}
            />

            {preview ? (
              <View style={styles.preview}>
                <Text style={styles.previewTitle}>Live preview</Text>
                <Text>
                  Farmer rate {preview.patti.farmerRatePerKg}/kg · Gross{' '}
                  {formatInr(preview.patti.grossValue)}
                </Text>
                <Text>
                  −H {preview.patti.hamali} −B {preview.patti.bhada} −S{' '}
                  {preview.patti.stationery}
                </Text>
                <Text style={styles.big}>
                  Farmer Patti {formatInr(preview.patti.netPayable)}
                </Text>
                <Text style={{ marginTop: 8 }}>
                  Sold {formatInr(preview.vendor.soldValue)} + Comm{' '}
                  {formatInr(preview.vendor.commission)} + Cess{' '}
                  {formatInr(preview.vendor.cess)}
                </Text>
                <Text style={styles.big}>
                  Vendor Bill {formatInr(preview.vendor.totalReceivable)}
                </Text>
              </View>
            ) : null}

            {!alreadyBilledSaleId ? (
              <PrimaryButton
                title="Save Sale (Atomic)"
                onPress={saveBill}
                loading={saving}
              />
            ) : (
              <>
                <SecondaryButton title="Reprint Patti" onPress={reprint} />
                <View style={{ height: 8 }} />
                <SecondaryButton
                  title="Share Farmer Patti PDF"
                  onPress={sharePattiPdf}
                />
                <View style={{ height: 8 }} />
                <SecondaryButton
                  title="Share Vendor Bill PDF"
                  onPress={shareVendorPdf}
                />
              </>
            )}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: spacing.xl,
    marginBottom: 8,
    fontWeight: '700',
    color: colors.textMuted,
  },
  pending: {
    padding: 14,
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  pendingTitle: { fontWeight: '700', color: colors.text },
  pendingMeta: { color: colors.textMuted, marginTop: 4 },
  cameraWrap: { height: 360, marginBottom: 16 },
  camera: { flex: 1, borderRadius: 12, overflow: 'hidden', marginBottom: 12 },
  card: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  meta: { color: colors.textMuted, marginTop: 4, marginBottom: 4 },
  dropItem: {
    padding: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  preview: {
    backgroundColor: colors.bgAlt,
    borderRadius: 10,
    padding: 12,
    marginVertical: 12,
  },
  previewTitle: { fontWeight: '700', marginBottom: 6, color: colors.textMuted },
  big: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.accentDark,
    marginTop: 4,
  },
});
