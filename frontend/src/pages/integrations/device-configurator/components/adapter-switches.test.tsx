// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import i18n from '@/i18n/config';
import { configuratorStore, type Adapter, type AdapterExports, type Device } from '@/stores/device-configurator';
import { fireEvent, render, screen } from '@/test/render';
import { exportReason } from '../utils';
import { AdapterSwitches } from './adapter-switches';

const matter: Adapter = {
  id: 'matter-bridge',
  title: { ru: 'Matter', en: 'Matter' },
  url: 'integrations/matter-bridge',
};

const okMatter: AdapterExports = {
  id: 'matter-bridge', state: 'ok', export_new_devices: true, devices: { d: { enabled: true } },
};
const unread: AdapterExports = { id: 'matter-bridge', state: 'error', error: 'HTTP 503: device_metadata_unread' };

const device = (fields: Partial<Device> = {}): Device => ({
  id: 'did:d', did: 'd', name: 'd', zoneId: '', rows: [], ...fields,
});

// Drop the previous test's edits before render: dropping them later rerenders a mounted component.
const show = (adapters: Adapter[], read: AdapterExports[] | null, target = device()) => {
  runInAction(() => {
    configuratorStore.revert();
    configuratorStore.devices = [target];
    configuratorStore.adapters = adapters;
    configuratorStore.exports.states = Object.fromEntries((read ?? []).map((item) => [item.id, item]));
    configuratorStore.exports.reading = read ? 'read' : 'loading';
  });
  render(<AdapterSwitches target={target} />);
  return target;
};

const matterBox = () => screen.getByRole('checkbox', { name: 'Matter' }) as HTMLInputElement;
const note = () => document.getElementById(matterBox().getAttribute('aria-describedby'));

describe('AdapterSwitches', () => {
  it('shows a switch for every adapter of the registry', () => {
    show([matter, { ...matter, id: 'homekit', title: { en: 'HomeKit' } }], [okMatter, { ...okMatter, id: 'homekit' }]);
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  });

  it('shows nothing without adapters in the registry', () => {
    show([], []);

    expect(screen.queryByText('configurator.labels.show-in-apps')).toBeNull();
    expect(screen.queryByText('configurator.labels.no-apps')).toBeNull();
  });

  it('shows a loader instead of the switch while the adapters have not answered', () => {
    show([matter], null);

    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('status', { hidden: true }).classList).toContain('configurator-switchLoader');
    expect(screen.queryByText('configurator.labels.no-apps')).toBeNull();
  });

  it('takes the record of the adapter, else its default, and keeps a switch that is turned back as unchanged', () => {
    const target = show([matter], [{ ...okMatter, devices: { d: { enabled: false } } }]);
    expect(matterBox().checked).toBe(false);
    expect(screen.getByText('configurator.labels.no-apps')).toBeTruthy();

    fireEvent.click(matterBox());
    expect(matterBox().checked).toBe(true);
    expect(configuratorStore.exports.pending).toEqual({ 'matter-bridge': { [target.id]: true } });

    fireEvent.click(matterBox());
    expect(configuratorStore.exports.pending).toEqual({});
  });

  it.each([
    ['stopped', {}, true],
    ['unreachable', {}, true],
    ['timeout', {}, true],
    ['error', { error: 'bad answer' }, true],
    ['unsupported', {}, false],
    ['unreachable', { isConverterSilent: true }, false],
  ] as const)('shows a disabled red switch described by a warning for %s %o, with a link to the adapter: %s', (
    state, extra, hasLink,
  ) => {
    show([matter], [{ id: 'matter-bridge', state, ...extra }]);

    expect(matterBox().checked).toBe(false);
    expect(matterBox().disabled).toBe(true);
    expect(matterBox().closest('.toggle-switchy-invalid')).toBeTruthy();
    expect(note().textContent).toContain('configurator.labels.adapter-problem');
    expect(note().getAttribute('role')).toBe('alert');
    expect(screen.queryAllByRole('link', { name: 'configurator.labels.adapter-page' })
      .map((link) => link.getAttribute('href')))
      .toEqual(hasLink ? ['/integrations/matter-bridge'] : []);
    expect(screen.queryByText('configurator.labels.no-apps')).toBeNull();
  });

  it('shows a dash and a link to the adapter page for an adapter without the api', () => {
    show([matter], [{ id: 'matter-bridge', state: 'no_api' }]);

    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'configurator.labels.adapter-page' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('AdapterSwitches notes for screen readers and own words', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('hides the dash of an adapter without the api and reads its reason after the adapter name', () => {
    show([matter], [{ id: 'matter-bridge', state: 'no_api' }]);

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
    show([matter], [unread]);

    expect(screen.getByRole('alert').textContent).toContain('configurator.labels.adapter-problem');
    expect(screen.getByRole('link', { name: 'configurator.labels.adapter-page' }).getAttribute('href'))
      .toBe('/integrations/matter-bridge');
  });
});
