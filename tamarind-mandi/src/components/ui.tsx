import React from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { colors, common, spacing, typography } from '../theme';
import { formatInr } from '../billing/money';

export function Screen({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[common.screen, style]}>{children}</View>;
}

export function Header({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
}) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable onPress={onBack} style={styles.backBtn} hitSlop={12}>
          <Text style={styles.backText}>←</Text>
        </Pressable>
      ) : (
        <View style={{ width: 36 }} />
      )}
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={styles.headerTitle}>{title}</Text>
        {subtitle ? <Text style={styles.headerSub}>{subtitle}</Text> : null}
      </View>
      <View style={{ width: 36 }} />
    </View>
  );
}

export function BrandHeader() {
  return (
    <View style={styles.brandWrap}>
      <Text style={typography.brand}>TAMARIND MANDI</Text>
      <Text style={styles.brandSub}>Commission Billing</Text>
    </View>
  );
}

export function SummaryCard({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <View style={[styles.summaryCard, emphasize && styles.summaryEmph]}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

export const Field = React.forwardRef<
  React.ComponentRef<typeof TextInput>,
  { label: string } & TextInputProps
>(function Field({ label, ...props }, ref) {
  return (
    <View style={styles.field}>
      {label ? <Text style={common.label}>{label}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.accentSoft}
        {...props}
        style={[common.input, props.style]}
      />
    </View>
  );
});

export function PrimaryButton({
  title,
  onPress,
  disabled,
  loading,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        common.primaryBtn,
        (disabled || loading) && { opacity: 0.55 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={common.primaryBtnText}>{title}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  title,
  onPress,
  disabled,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[common.secondaryBtn, disabled && { opacity: 0.55 }]}
    >
      <Text style={common.secondaryBtnText}>{title}</Text>
    </Pressable>
  );
}

export function ModuleLink({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.moduleLink}>
      <Text style={styles.moduleText}>{title}</Text>
      <Text style={styles.moduleChevron}>›</Text>
    </Pressable>
  );
}

export function MoneyText({ amount }: { amount: number }) {
  return <Text style={typography.number}>{formatInr(amount)}</Text>;
}

export function EmptyState({ message }: { message: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyText}>{message}</Text>
    </View>
  );
}

export function LiveTotals({
  gross,
  suit,
  net,
}: {
  gross: number;
  suit: number;
  net: number;
}) {
  return (
    <View style={styles.liveTotals}>
      <View style={styles.liveItem}>
        <Text style={common.label}>Gross</Text>
        <Text style={typography.number}>{gross}</Text>
      </View>
      <View style={styles.liveItem}>
        <Text style={common.label}>Suit</Text>
        <Text style={typography.number}>{suit}</Text>
      </View>
      <View style={styles.liveItem}>
        <Text style={common.label}>Net</Text>
        <Text style={[typography.number, { color: colors.success }]}>
          {net}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  headerSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    fontSize: 24,
    color: colors.accentDark,
  },
  brandWrap: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  brandSub: {
    marginTop: 4,
    color: colors.textMuted,
    letterSpacing: 1,
    fontSize: 13,
  },
  summaryCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    margin: spacing.xs,
  },
  summaryEmph: {
    borderColor: colors.accent,
  },
  summaryLabel: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.accentDark,
  },
  field: {
    marginBottom: spacing.md,
  },
  moduleLink: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  moduleText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  moduleChevron: {
    fontSize: 22,
    color: colors.accent,
  },
  empty: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 15,
  },
  liveTotals: {
    flexDirection: 'row',
    backgroundColor: colors.bgAlt,
    borderRadius: 12,
    padding: spacing.md,
    marginVertical: spacing.md,
  },
  liveItem: {
    flex: 1,
    alignItems: 'center',
  },
});
