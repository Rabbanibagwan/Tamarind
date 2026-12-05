/**
 * ESC/POS Bluetooth Classic printing module for Android.
 * Uses a pluggable native bridge when available; otherwise reports hardware unavailable
 * without duplicating transactions on retry.
 */

import type { SqlDatabase } from '../db/types';
import { newId } from '../utils/id';
import { nowIsoUtc } from '../utils/businessDate';

export interface BtDevice {
  id: string;
  name: string;
  address: string;
}

export interface PrintResult {
  ok: boolean;
  error?: string;
  hardwareAvailable: boolean;
}

export interface EscPosBridge {
  isAvailable(): boolean;
  listPairedDevices(): Promise<BtDevice[]>;
  connect(address: string): Promise<void>;
  disconnect(): Promise<void>;
  printRaw(bytes: Uint8Array): Promise<void>;
  getConnectionStatus(): Promise<'connected' | 'disconnected' | 'unavailable'>;
}

const ESC = 0x1b;
const GS = 0x1d;

export function encodeEscPosText(
  lines: string[],
  opts?: { bold?: boolean; large?: boolean; cut?: boolean }
): Uint8Array {
  const chunks: number[] = [];
  // Init
  chunks.push(ESC, 0x40);
  if (opts?.large) {
    chunks.push(GS, 0x21, 0x11); // double width+height
  }
  if (opts?.bold) {
    chunks.push(ESC, 0x45, 0x01);
  }
  for (const line of lines) {
    for (let i = 0; i < line.length; i++) {
      chunks.push(line.charCodeAt(i) & 0xff);
    }
    chunks.push(0x0a);
  }
  if (opts?.bold) chunks.push(ESC, 0x45, 0x00);
  if (opts?.large) chunks.push(GS, 0x21, 0x00);
  // Feed + optional cut
  chunks.push(0x0a, 0x0a, 0x0a);
  if (opts?.cut !== false) {
    chunks.push(GS, 0x56, 0x00);
  }
  return Uint8Array.from(chunks);
}

/** Minimal QR ESC/POS (model 2) — many ESC/POS printers support this */
export function encodeEscPosQr(data: string): Uint8Array {
  const store = Array.from(data).map((c) => c.charCodeAt(0) & 0xff);
  const len = store.length + 3;
  const pL = len & 0xff;
  const pH = (len >> 8) & 0xff;
  const chunks: number[] = [
    ESC, 0x40,
    // Select model
    GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00,
    // Size
    GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x06,
    // Error correction
    GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31,
    // Store
    GS, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30,
    ...store,
    // Print
    GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30,
    0x0a, 0x0a,
  ];
  return Uint8Array.from(chunks);
}

class StubBridge implements EscPosBridge {
  isAvailable(): boolean {
    return false;
  }
  async listPairedDevices(): Promise<BtDevice[]> {
    return [];
  }
  async connect(): Promise<void> {
    throw new Error('Bluetooth ESC/POS hardware unavailable on this platform');
  }
  async disconnect(): Promise<void> {}
  async printRaw(): Promise<void> {
    throw new Error('Bluetooth ESC/POS hardware unavailable on this platform');
  }
  async getConnectionStatus() {
    return 'unavailable' as const;
  }
}

let bridge: EscPosBridge = new StubBridge();

export function setEscPosBridge(next: EscPosBridge): void {
  bridge = next;
}

export function getEscPosBridge(): EscPosBridge {
  return bridge;
}

export async function listPrinters(): Promise<BtDevice[]> {
  if (!bridge.isAvailable()) return [];
  return bridge.listPairedDevices();
}

export async function printDocument(
  db: SqlDatabase | null,
  opts: {
    documentType: string;
    referenceId: string;
    lines: string[];
    qrPayload?: string;
    deviceAddress?: string;
    deviceName?: string;
    bold?: boolean;
    large?: boolean;
  }
): Promise<PrintResult> {
  const hardwareAvailable = bridge.isAvailable();
  if (!hardwareAvailable) {
    if (db) {
      await db.run(
        `INSERT INTO print_history (id, document_type, reference_id, device_name, status, error_message, created_at)
         VALUES (?,?,?,?,?,?,?)`,
        [
          newId('prn'),
          opts.documentType,
          opts.referenceId,
          opts.deviceName ?? null,
          'failed',
          'Bluetooth ESC/POS hardware unavailable',
          nowIsoUtc(),
        ]
      );
    }
    return {
      ok: false,
      hardwareAvailable: false,
      error:
        'Bluetooth ESC/POS hardware unavailable — preview/PDF still works; retry print when printer is paired',
    };
  }

  try {
    if (opts.deviceAddress) {
      await bridge.connect(opts.deviceAddress);
    }
    const textBytes = encodeEscPosText(opts.lines, {
      bold: opts.bold ?? true,
      large: opts.large ?? true,
      cut: false,
    });
    await bridge.printRaw(textBytes);
    if (opts.qrPayload) {
      await bridge.printRaw(encodeEscPosQr(opts.qrPayload));
    }
    await bridge.printRaw(encodeEscPosText([''], { cut: true }));
    if (db) {
      await db.run(
        `INSERT INTO print_history (id, document_type, reference_id, device_name, status, error_message, created_at)
         VALUES (?,?,?,?,?,?,?)`,
        [
          newId('prn'),
          opts.documentType,
          opts.referenceId,
          opts.deviceName ?? null,
          'success',
          null,
          nowIsoUtc(),
        ]
      );
    }
    return { ok: true, hardwareAvailable: true };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (db) {
      await db.run(
        `INSERT INTO print_history (id, document_type, reference_id, device_name, status, error_message, created_at)
         VALUES (?,?,?,?,?,?,?)`,
        [
          newId('prn'),
          opts.documentType,
          opts.referenceId,
          opts.deviceName ?? null,
          'failed',
          message,
          nowIsoUtc(),
        ]
      );
    }
    return { ok: false, hardwareAvailable: true, error: message };
  }
}

export function buildBagSlipLines(opts: {
  serialNo: number;
  bagCount: number;
  farmerShort?: string;
  rateHint?: string;
  weightLine: string;
}): string[] {
  const header = `${opts.serialNo}/${opts.bagCount}${
    opts.farmerShort ? ` ${opts.farmerShort}` : ''
  }${opts.rateHint ? ` ${opts.rateHint}` : ''}`;
  return ['', center(header, 32), center(opts.weightLine, 32), ''];
}

function center(text: string, width: number): string {
  if (text.length >= width) return text;
  const pad = Math.floor((width - text.length) / 2);
  return ' '.repeat(pad) + text;
}

export function wrapWeightLine(line: string, max = 32): string[] {
  if (line.length <= max) return [line];
  const chunks: string[] = [];
  let rest = line;
  while (rest.length > max) {
    chunks.push(rest.slice(0, max));
    rest = rest.slice(max);
  }
  if (rest) chunks.push(rest);
  return chunks;
}
