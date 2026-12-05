import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Field,
  Header,
  PrimaryButton,
  Screen,
} from '../../src/components/ui';
import { useDb } from '../../src/hooks/DbContext';
import {
  getBillingSettings,
  updateBillingSettings,
} from '../../src/db/repositories/settingsRepo';
import type { BillingSettingsSnapshot } from '../../src/billing/settingsDefaults';
import { common } from '../../src/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const { db, bump } = useDb();
  const [s, setS] = useState<BillingSettingsSnapshot | null>(null);

  useEffect(() => {
    if (!db) return;
    getBillingSettings(db).then(setS);
  }, [db]);

  const save = async () => {
    if (!db || !s) return;
    await updateBillingSettings(db, s);
    bump();
    Alert.alert('Settings saved', 'New transactions will snapshot these values');
  };

  if (!s) {
    return (
      <Screen>
        <Header title="Settings" onBack={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title="Billing Settings" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={common.content}>
        <Field
          label="Business name"
          value={s.businessName}
          onChangeText={(t) => setS({ ...s, businessName: t })}
        />
        <Field
          label="Address"
          value={s.businessAddress}
          onChangeText={(t) => setS({ ...s, businessAddress: t })}
        />
        <Field
          label="Mobile"
          value={s.businessMobile}
          onChangeText={(t) => setS({ ...s, businessMobile: t })}
        />
        <Field
          label="Suit slab (kg)"
          value={String(s.suitSlabKg)}
          onChangeText={(t) => setS({ ...s, suitSlabKg: Number(t) || 20 })}
          keyboardType="decimal-pad"
        />
        <Field
          label="Farmer rate deduction %"
          value={String(s.farmerRateDeductionPercent)}
          onChangeText={(t) =>
            setS({ ...s, farmerRateDeductionPercent: Number(t) || 0 })
          }
          keyboardType="decimal-pad"
        />
        <Field
          label="Hamali per bag"
          value={String(s.hamaliPerBag)}
          onChangeText={(t) => setS({ ...s, hamaliPerBag: Number(t) || 0 })}
          keyboardType="decimal-pad"
        />
        <Field
          label="Default Bhada"
          value={String(s.defaultBhada)}
          onChangeText={(t) => setS({ ...s, defaultBhada: Number(t) || 0 })}
          keyboardType="decimal-pad"
        />
        <Field
          label="Stationery"
          value={String(s.stationeryFlat)}
          onChangeText={(t) => setS({ ...s, stationeryFlat: Number(t) || 0 })}
          keyboardType="decimal-pad"
        />
        <Field
          label="Vendor commission %"
          value={String(s.vendorCommissionPercent)}
          onChangeText={(t) =>
            setS({ ...s, vendorCommissionPercent: Number(t) || 0 })
          }
          keyboardType="decimal-pad"
        />
        <Field
          label="Cess %"
          value={String(s.cessPercent)}
          onChangeText={(t) => setS({ ...s, cessPercent: Number(t) || 0 })}
          keyboardType="decimal-pad"
        />
        <Field
          label="Paper width mm (58/80/100)"
          value={String(s.paperWidthMm)}
          onChangeText={(t) => {
            const n = Number(t);
            if (n === 58 || n === 80 || n === 100) {
              setS({ ...s, paperWidthMm: n });
            }
          }}
          keyboardType="number-pad"
        />
        <Field
          label="Date format"
          value={s.dateFormat}
          onChangeText={(t) => setS({ ...s, dateFormat: t })}
        />
        <View style={{ height: 12 }} />
        <PrimaryButton title="Save Settings" onPress={save} />
      </ScrollView>
    </Screen>
  );
}
