import React, { useState } from 'react';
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
import {
  Field,
  Header,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import {
  REPORT_CATALOG,
  runReport,
  type ReportId,
  buildDailyClosing,
} from '../../src/services/reports';
import { shareHtmlAsPdf } from '../../src/services/pdf';
import { formatInr } from '../../src/billing/money';
import { colors, common, spacing } from '../../src/theme';

export default function ReportsScreen() {
  const router = useRouter();
  const { db, businessDate } = useDb();
  const [fromDate, setFromDate] = useState(businessDate);
  const [toDate, setToDate] = useState(businessDate);
  const [selected, setSelected] = useState<ReportId>('daily_closing');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [closingText, setClosingText] = useState('');

  const run = async () => {
    if (!db) return;
    const data = await runReport(db, selected, fromDate, toDate);
    setRows(data);
    if (selected === 'daily_closing') {
      const c = await buildDailyClosing(db, fromDate);
      setClosingText(
        [
          `Daily Closing — ${c.businessDate}`,
          `Bags: ${c.totalBags} (pending ${c.pendingBags}, billed ${c.billedBags})`,
          `Gross ${c.totalGross} · Suit ${c.totalSuit} · Net ${c.totalNet}`,
          `Bhada ${formatInr(c.totalBhada)}`,
          `Sold value ${formatInr(c.soldValue)}`,
          `Commission ${formatInr(c.commission)} · Cess ${formatInr(c.cess)}`,
          `Vendor receivable ${formatInr(c.vendorReceivable)}`,
          `Farmer payable ${formatInr(c.farmerPayable)}`,
          `Hamali ${formatInr(c.hamali)} · Stationery ${formatInr(c.stationery)}`,
          `Farmer payments ${formatInr(c.farmerPayments)}`,
          `Vendor collections ${formatInr(c.vendorCollections)}`,
          `Net spread (not merchant profit) ${formatInr(c.netSpread)}`,
        ].join('\n')
      );
    } else {
      setClosingText('');
    }
  };

  const sharePdf = async () => {
    if (!closingText && rows.length === 0) {
      Alert.alert('Run a report first');
      return;
    }
    const body =
      closingText ||
      `<pre>${JSON.stringify(rows, null, 2)}</pre>`;
    const html = `<html><body style="font-family:serif;padding:24px;color:#3b2414">
      <h1>Tamarind Mandi — ${selected}</h1>
      <pre style="white-space:pre-wrap">${body.replace(/</g, '&lt;')}</pre>
      </body></html>`;
    await shareHtmlAsPdf(html, `${selected}.pdf`);
  };

  return (
    <Screen>
      <Header title="Reports" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={common.content}>
        <Field label="From (YYYY-MM-DD)" value={fromDate} onChangeText={setFromDate} />
        <Field label="To (YYYY-MM-DD)" value={toDate} onChangeText={setToDate} />
        <Text style={common.label}>Report</Text>
        <FlatList
          data={[...REPORT_CATALOG]}
          keyExtractor={(i) => i.id}
          scrollEnabled={false}
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.item,
                selected === item.id && styles.itemOn,
              ]}
              onPress={() => setSelected(item.id)}
            >
              <Text
                style={{
                  color:
                    selected === item.id ? colors.white : colors.text,
                  fontWeight: '600',
                }}
              >
                {item.title}
              </Text>
            </Pressable>
          )}
        />
        <PrimaryButton title="Run Report" onPress={run} />
        <View style={{ height: 8 }} />
        <SecondaryButton title="Share / Download PDF" onPress={sharePdf} />

        {closingText ? (
          <View style={styles.out}>
            <Text style={styles.outText}>{closingText}</Text>
          </View>
        ) : null}
        {rows.length > 0 && selected !== 'daily_closing' ? (
          <View style={styles.out}>
            <Text style={styles.outText}>
              {JSON.stringify(rows, null, 2)}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: 6,
  },
  itemOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  out: {
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.bgAlt,
    borderRadius: 10,
  },
  outText: { color: colors.text, fontFamily: 'monospace' },
});

