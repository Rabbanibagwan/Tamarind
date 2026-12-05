/**
 * Android Bluetooth Classic ESC/POS bridge placeholder.
 * On a real device with a development build, replace Stub with native module
 * (BluetoothSocket + OutputStream write of ESC/POS bytes).
 */
import {
  setEscPosBridge,
  type EscPosBridge,
  type BtDevice,
} from '../../src/services/printer';
import { Platform } from 'react-native';

class AndroidUnavailableBridge implements EscPosBridge {
  isAvailable(): boolean {
    return false;
  }
  async listPairedDevices(): Promise<BtDevice[]> {
    return [];
  }
  async connect(_address: string): Promise<void> {
    throw new Error(
      'Bluetooth ESC/POS requires a paired Android thermal printer and native BT Classic module'
    );
  }
  async disconnect(): Promise<void> {}
  async printRaw(_bytes: Uint8Array): Promise<void> {
    throw new Error(
      'Bluetooth ESC/POS hardware unavailable — use Save & Print retry when printer is ready (no duplicate txs)'
    );
  }
  async getConnectionStatus() {
    return 'unavailable' as const;
  }
}

export function installEscPosBridge(): void {
  // Always register the bridge; availability is false without native BT.
  // Future: requireNativeModule('EscPosBt') when linked in a custom dev client.
  if (Platform.OS === 'android') {
    setEscPosBridge(new AndroidUnavailableBridge());
  } else {
    setEscPosBridge(new AndroidUnavailableBridge());
  }
}
