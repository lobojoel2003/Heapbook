/// <reference lib="dom" />
/**
 * Web Bluetooth connection to a scale. Works in Chromium-based browsers (Chrome, Edge, Android)
 * over HTTPS or localhost. Safari and Firefox do not ship Web Bluetooth; Heapbook falls back to
 * bucket taps and typed weights there.
 */
import { parseScaleLine, parseWeightMeasurement, type ScaleReading } from './scale-parsers.ts';

export const WEIGHT_SCALE_SERVICE = 0x181d;
export const WEIGHT_MEASUREMENT = 0x2a9d;
export const NUS_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
export const NUS_TX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

// Minimal Web Bluetooth typings: the DOM lib does not include them.
interface BleCharacteristic extends EventTarget {
	value?: DataView;
	startNotifications(): Promise<BleCharacteristic>;
}
interface BleService {
	getCharacteristic(uuid: number | string): Promise<BleCharacteristic>;
}
interface BleServer {
	connected: boolean;
	getPrimaryService(uuid: number | string): Promise<BleService>;
	disconnect(): void;
}
interface BleDevice extends EventTarget {
	name?: string;
	gatt?: { connect(): Promise<BleServer> };
}
interface BluetoothApi {
	getAvailability?: () => Promise<boolean>;
	requestDevice(options: {
		filters?: { services?: (number | string)[]; namePrefix?: string }[];
		optionalServices?: (number | string)[];
		acceptAllDevices?: boolean;
	}): Promise<BleDevice>;
}

function bluetooth(): BluetoothApi | undefined {
	return (navigator as Navigator & { bluetooth?: BluetoothApi }).bluetooth;
}

export function isBluetoothSupported(): boolean {
	return typeof navigator !== 'undefined' && !!bluetooth() && window.isSecureContext;
}

export interface ScaleConnection {
	name: string;
	protocol: 'weight-scale' | 'uart';
	disconnect(): void;
}

/**
 * Asks the user to pick a scale, then streams readings to `onReading`.
 * Throws if the user cancels the picker or the device offers neither known service.
 */
export async function connectScale(
	onReading: (r: ScaleReading) => void,
	onDisconnect: () => void
): Promise<ScaleConnection> {
	const bt = bluetooth();
	if (!bt) throw new Error('Web Bluetooth is not available in this browser.');

	const device = await bt.requestDevice({
		filters: [{ services: [WEIGHT_SCALE_SERVICE] }, { services: [NUS_SERVICE] }],
		optionalServices: [WEIGHT_SCALE_SERVICE, NUS_SERVICE]
	});
	if (!device.gatt) throw new Error('This device does not offer GATT services.');
	device.addEventListener('gattserverdisconnected', onDisconnect);
	const server = await device.gatt.connect();
	const name = device.name ?? 'Bluetooth scale';

	try {
		const service = await server.getPrimaryService(WEIGHT_SCALE_SERVICE);
		const ch = await service.getCharacteristic(WEIGHT_MEASUREMENT);
		ch.addEventListener('characteristicvaluechanged', () => {
			const reading = ch.value && parseWeightMeasurement(ch.value);
			if (reading) onReading(reading);
		});
		await ch.startNotifications();
		return { name, protocol: 'weight-scale', disconnect: () => server.disconnect() };
	} catch {
		// Not a standard weight scale: try the UART text stream.
	}

	const service = await server.getPrimaryService(NUS_SERVICE);
	const ch = await service.getCharacteristic(NUS_TX);
	const decoder = new TextDecoder();
	let buffer = '';
	ch.addEventListener('characteristicvaluechanged', () => {
		if (!ch.value) return;
		buffer += decoder.decode(ch.value, { stream: true });
		const lines = buffer.split(/\r?\n/);
		buffer = lines.pop() ?? '';
		for (const line of lines) {
			const reading = parseScaleLine(line);
			if (reading) onReading(reading);
		}
	});
	await ch.startNotifications();
	return { name, protocol: 'uart', disconnect: () => server.disconnect() };
}
