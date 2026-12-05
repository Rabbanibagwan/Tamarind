import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useScreenFocus } from '../src/hooks/useScreenFocus';
import {
  BrandHeader,
  ModuleLink,
  PrimaryButton,
  SecondaryButton,
  SummaryCard,
  Screen,
} from '../src/components/ui';
import { useDb } from '../src/hooks/DbContext';
import { getDashboardTotals } from '../src/db/repositories/dashboardRepo';
import type { DashboardTotals } from '../src/types/models';
import { formatInr } from '../src/billing/money';
import {
  formatBusinessDateDisplay,
  shiftBusinessDate,
} from '../src/utils/businessDate';
import { colors, common, spacing } from '../src/theme';

const EMPTY: DashboardTotals = {
  netPayableToFarmers: 0,
  totalSoldValue: 0,
  totalBhada: 0,
  totalBags: 0,
};

export default function HomeScreen() {
  const router = useRouter();
  const { db, ready, error, businessDate, setBusinessDate, refreshToken } =
    useDb();
  const [totals, setTotals] = useState<DashboardTotals>(EMPTY);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    try {
      const t = await getDashboardTotals(db, businessDate);
      setTotals(t);
    } finally {
      setLoading(false);
    }
  }, [db, businessDate]);

  useEffect(() => {
    load();
  }, [load, refreshToken]);

  useScreenFocus(
    useCallback(() => {
      load();
    }, [load])
  );

  if (!ready) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </Screen>
    );
  }

  if (error || !db) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={{ color: colors.danger }}>
            Database error: {error ?? 'unavailable'}
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={common.content}>
        <BrandHeader />

        <View style={styles.dateRow}>
          <Pressable
            onPress={() =>
              setBusinessDate(shiftBusinessDate(businessDate, -1))
            }
            style={styles.dateBtn}
          >
            <Text style={styles.dateBtnText}>‹</Text>
          </Pressable>
          <Text style={styles.dateText}>
            {formatBusinessDateDisplay(businessDate)}
          </Text>
          <Pressable
            onPress={() => setBusinessDate(shiftBusinessDate(businessDate, 1))}
            style={styles.dateBtn}
          >
            <Text style={styles.dateBtnText}>›</Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.accent} style={{ margin: 24 }} />
        ) : (
          <View style={styles.grid}>
            <SummaryCard
              label="Net Payable to Farmers"
              value={formatInr(totals.netPayableToFarmers)}
              emphasize
            />
            <SummaryCard
              label="Total Sold Value"
              value={formatInr(totals.totalSoldValue)}
            />
            <SummaryCard
              label="Total Bhada"
              value={formatInr(totals.totalBhada)}
            />
            <SummaryCard
              label="Total No. of Bags"
              value={String(totals.totalBags)}
            />
          </View>
        )}

        <View style={styles.actions}>
          <PrimaryButton
            title="FARMER BAG ENTRY"
            onPress={() => router.push('/bag-entry')}
          />
          <View style={{ height: 10 }} />
          <SecondaryButton
            title="CREATE FARMER BILL / PATTI"
            onPress={() => router.push('/create-bill')}
          />
        </View>

        <Text style={styles.section}>Modules</Text>
        <ModuleLink
          title="Farmer Bag Entry Register"
          onPress={() => router.push('/bag-register')}
        />
        <ModuleLink
          title="Pending / Unsold Bags"
          onPress={() => router.push('/pending-bags')}
        />
        <ModuleLink
          title="Farmer Patti Register"
          onPress={() => router.push('/patti')}
        />
        <ModuleLink
          title="Vendor Bills"
          onPress={() => router.push('/vendor-bills')}
        />
        <ModuleLink title="Farmers" onPress={() => router.push('/farmers')} />
        <ModuleLink title="Vendors" onPress={() => router.push('/vendors')} />
        <ModuleLink
          title="Farmer Payments"
          onPress={() => router.push('/payments')}
        />
        <ModuleLink
          title="Vendor Collections"
          onPress={() => router.push('/collections')}
        />
        <ModuleLink title="Reports" onPress={() => router.push('/reports')} />
        <ModuleLink
          title="Printer"
          onPress={() => router.push('/printer')}
        />
        <ModuleLink
          title="Settings"
          onPress={() => router.push('/settings')}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  dateBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBtnText: { fontSize: 22, color: colors.accentDark },
  dateText: {
    marginHorizontal: 16,
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
    marginBottom: spacing.xl,
  },
  actions: { marginBottom: spacing.xl },
  section: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 8,
    letterSpacing: 0.6,
  },
});
