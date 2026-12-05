export function newId(prefix?: string): string {
  const id =
    globalThis.crypto?.randomUUID?.() ??
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  return prefix ? `${prefix}_${id}` : id;
}

/** Versioned QR payload id — unique per entry, not serial alone */
export function newQrId(businessDate: string, serialNo: number): string {
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `TM|${businessDate}|S${serialNo}|v1|${stamp}${rand}`;
}

export function parseQrPayload(raw: string): {
  businessDate?: string;
  serialNo?: number;
  qrId: string;
} {
  const trimmed = raw.trim();
  if (trimmed.startsWith('TM|')) {
    const parts = trimmed.split('|');
    return {
      businessDate: parts[1],
      serialNo: parts[2]?.startsWith('S')
        ? Number(parts[2].slice(1))
        : undefined,
      qrId: trimmed,
    };
  }
  return { qrId: trimmed };
}
