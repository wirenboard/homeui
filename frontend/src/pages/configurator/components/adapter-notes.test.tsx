// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import i18n from '@/i18n/config';
import { configuratorStore, type Adapter, type AdapterExports, type Device } from '@/stores/configurator';
import { render, screen } from '@/test/render';
import { exportReason } from '../utils';
import { AdapterSwitches } from './adapter-switches';

const matter: Adapter = {
  id: 'matter-bridge',
  title: { ru: 'Matter', en: 'Matter' },
  url: 'integrations/matter-bridge',
};

const unread: AdapterExports = { id: 'matter-bridge', state: 'error', error: 'HTTP 503: device_metadata_unread' };

const show = (read: AdapterExports) => {
  const target: Device = { id: 'did:d', did: 'd', name: 'd', zoneId: '', rows: [] };
  runInAction(() => {
    configuratorStore.revert();
    configuratorStore.devices = [target];
    configuratorStore.adapters = [matter];
    configuratorStore.exports.states = { [read.id]: read };
    configuratorStore.exports.reading = 'read';
  });
  render(<AdapterSwitches target={target} />);
};

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('AdapterSwitches notes for screen readers and own words', () => {
  it('hides the dash of an adapter without the api and reads its reason after the adapter name', () => {
    show({ id: 'matter-bridge', state: 'no_api' });

    const switchLine = screen.getByText('Matter').closest('.configurator-switch');
    expect(screen.getByText('—').getAttribute('aria-hidden')).toBe('true');
    expect(switchLine.querySelector('.sr-only').textContent).toBe(exportReason({ state: 'no_api' }));
  });

  it('words an unreadable device metadata file of the adapter in own words in both languages', async () => {
    await i18n.changeLanguage('en');
    expect(exportReason(unread)).toBe('the device metadata file cannot be read — open the adapter page');
    await i18n.changeLanguage('ru');
    expect(exportReason(unread)).toBe('файл метаданных устройств не читается — откройте страницу адаптера');
  });

  it('keeps the link to the adapter page under the switch of an adapter with an unreadable metadata file', () => {
    show(unread);

    expect(screen.getByRole('alert').textContent).toContain('configurator.labels.adapter-problem');
    expect(screen.getByRole('link', { name: 'configurator.labels.adapter-page' }).getAttribute('href'))
      .toBe('/integrations/matter-bridge');
  });
});
