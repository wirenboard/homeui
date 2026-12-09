// @vitest-environment happy-dom
import { GlobalErrorStore } from './global-error-store';

describe('GlobalErrorStore.setError', () => {
  it('translates the failed scan error of wb-mqtt-serial and lists the failed ports in it, ' +
    'instead of showing its English fallback message', () => {
    const store = new GlobalErrorStore();
    const message = 'Some ports failed to scan. Check logs for more info';

    store.setError({
      id: 'com.wb.serial_driver.failed_to_scan_error',
      message,
      metadata: { failed_ports: ['/dev/ttyRS485-1 9600 8N2', '192.168.1.10:23'] },
    });

    expect(store.error).not.toBe(message);
    expect(store.error).toContain('/dev/ttyRS485-1 9600 8N2, 192.168.1.10:23');
  });

  it('shows the message of an error whose id has no translation', () => {
    const store = new GlobalErrorStore();

    store.setError({ id: 'com.wb.serial_driver.unknown_error', message: 'Unknown error', metadata: null });

    expect(store.error).toBe('Unknown error');
  });
});
