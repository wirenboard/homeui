// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore, type Adapter, type AdapterExposure, type Device } from '@/stores/device-configurator';
import { fireEvent, render, screen } from '@/test/render';
import { exposureReason } from '../utils';
import { AdapterSwitches } from './adapter-switches';

const matter: Adapter = {
  id: 'matter-bridge',
  title: { ru: 'Matter', en: 'Matter' },
  url: 'integrations/matter-bridge',
};

const okMatter: AdapterExposure = {
  id: 'matter-bridge', state: 'ok', expose_new_devices: true, devices: { d: { enabled: true } },
};

const device = (fields: Partial<Device> = {}): Device => ({
  id: 'did:d', did: 'd', name: 'd', zoneId: '', rows: [], ...fields,
});

// Drop the previous test's edits before render: dropping them later rerenders a mounted component.
const show = (adapters: Adapter[], read: AdapterExposure[] | null, target = device()) => {
  runInAction(() => {
    configuratorStore.revert();
    configuratorStore.devices = [target];
    configuratorStore.adapters = adapters;
    configuratorStore.exposure.states = Object.fromEntries((read ?? []).map((item) => [item.id, item]));
    configuratorStore.exposure.reading = read ? 'read' : 'loading';
  });
  render(<AdapterSwitches target={target} />);
  return target;
};

const matterBox = () => screen.getByRole('checkbox', { name: 'Matter' }) as HTMLInputElement;
const note = () => document.getElementById(matterBox().getAttribute('aria-describedby'));

describe('AdapterSwitches', () => {
  it('shows nothing without adapters in the registry', () => {
    show([], []);

    expect(screen.queryByText('configurator.labels.expose-to-apps')).toBeNull();
    expect(screen.queryByText('configurator.labels.exposed-to-none')).toBeNull();
  });

  it('shows a loader instead of the switch while the adapters have not answered', () => {
    show([matter], null);

    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('status', { hidden: true }).classList).toContain('configurator-switchLoader');
    expect(screen.queryByText('configurator.labels.exposed-to-none')).toBeNull();
  });

  it('takes the record of the adapter and turns the switch on click', () => {
    show([matter], [{ ...okMatter, devices: { d: { enabled: false } } }]);
    expect(matterBox().checked).toBe(false);
    expect(screen.getByText('configurator.labels.exposed-to-none')).toBeTruthy();

    fireEvent.click(matterBox());
    expect(matterBox().checked).toBe(true);
  });

  it.each([
    ['stopped', {}, true],
    ['unsupported', {}, false],
    ['unreachable', { isBackendSilent: true }, false],
  ] as const)('shows a disabled switch described by a warning for %s %o, with a link to the adapter: %s', (
    state, extra, hasLink,
  ) => {
    show([matter], [{ id: 'matter-bridge', state, ...extra }]);

    expect(matterBox().checked).toBe(false);
    expect(matterBox().disabled).toBe(true);
    expect(note().textContent).toContain('configurator.labels.adapter-problem');
    expect(note().getAttribute('role')).toBe('alert');
    expect(screen.queryAllByRole('link', { name: 'configurator.labels.adapter-page' })
      .map((link) => link.getAttribute('href')))
      .toEqual(hasLink ? ['/integrations/matter-bridge'] : []);
  });

  it('shows a dash hidden from screen readers, the reason and a link to the adapter page '
    + 'for an adapter without the api', () => {
    show([matter], [{ id: 'matter-bridge', state: 'no_api' }]);

    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByText('—').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('Matter').closest('.configurator-switch').querySelector('.sr-only').textContent)
      .toBe(exposureReason({ state: 'no_api' }));
    expect(screen.getByRole('link', { name: 'configurator.labels.adapter-page' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
