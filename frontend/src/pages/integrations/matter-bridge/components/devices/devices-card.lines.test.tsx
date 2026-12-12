// @vitest-environment happy-dom
import { roleLabel } from '@/pages/integrations/device-configurator/utils';
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import { render, screen } from '@/test/render';
import {
  makeChannel, makeFabric, makeUnexposedPart, makePart, makeParts, makeReading,
} from '../../fixtures';
import { lineOf, partRows } from '../../test-helpers';
import { DevicesCard } from './devices-card';
import type { DevicesCardProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('react-responsive', () => ({ useMediaQuery: () => false }));

const showCard = (parts: MatterBridgeParts, props: Partial<DevicesCardProps> = {}) => render(
  <DevicesCard parts={parts} structure="part_as_flat_device" {...props} />,
);

describe('DevicesCard', () => {
  it('shows the first channel by reading alone, others with role or reason, a colour by swatch', () => {
    showCard(makeParts([makePart(1, 1, {
      channels: [
        makeChannel('on_off', 'lamp/K1', makeReading('on')),
        makeChannel('brightness', 'lamp/level', makeReading(null, '50', '%')),
        makeChannel('color', 'lamp/rgb', makeReading(null, '#FF0000'), { colour: '#FF0000' }),
        { role: 'color_temperature', control: 'lamp/cct', status: 'error', code: 'unit_unknown' },
      ],
    })]));

    expect(screen.queryByText(roleLabel('on_off'))).not.toBeInTheDocument();
    expect(['brightness', 'color', 'color_temperature']
      .map((role) => screen.getAllByText(roleLabel(role)).length)).toEqual([1, 1, 1]);
    expect(['matter-bridge.labels.reading-on', '50 units.%', '— matter-bridge.labels.reason-unit_unknown']
      .map((text) => lineOf(text))).toEqual(['plain', 'plain', 'problem']);
    expect(screen.getByText('50 units.%').firstElementChild).toBeNull();
    expect(screen.getByText('#FF0000').firstElementChild).toHaveStyle({ background: '#FF0000' });
  });

  it.each([
    { code: 'type_held', status: 'off', how: 'quiet' },
    { code: 'tail_repeated', status: 'error', how: 'problem' },
    // No status of its reason yet: its endpoint is being built this second.
    { code: 'type_unsupported', status: null, how: 'quiet' },
  ] as const)('shows a part not exposed for $code grey, its reason in a $how line', ({ code, status, how }) => {
    showCard(makeParts([makePart(1), makeUnexposedPart(2, code, status)]));

    expect(partRows().map((row) => (row.classList.contains('matterBridge-rowOff') ? 'grey' : 'plain')))
      .toEqual(['plain', 'grey']);
    expect(lineOf('matter-bridge.labels.not-exposed')).toBe(how);
    expect(screen.getByText(`— matter-bridge.labels.reason-${code}`)).toBeInTheDocument();
  });

  // Yandex subscribes by endpoint and passes the part by; Aqara subscribes to all of the bridge.
  it('shows the apps that pass a part by in a problem line under its channels, in the same cell', () => {
    showCard(makeParts([makePart(1, 1, {
      channels: [makeChannel('on_off', 'relay/K1', makeReading('on'))],
      followed_by: { missed_by: [1], answers: [{ index: 1, answer: 'no' }, { index: 2, answer: 'wildcard' }] },
    })]), { fabrics: [makeFabric(1, 'Yandex'), makeFabric(2, 'Aqara')] });
    const said = 'matter-bridge.labels.apps-no(names=Yandex)';

    expect(lineOf(said)).toBe('problem');
    expect(screen.getByText(said).closest('td'))
      .toBe(screen.getByText('matter-bridge.labels.reading-on').closest('td'));
  });

  it('says nothing of the apps beside a part no app passes by', () => {
    showCard(makeParts([makePart(1, 1, {
      followed_by: { missed_by: [], answers: [{ index: 1, answer: 'yes' }, { index: 2, answer: 'wildcard' }] },
    })]), { fabrics: [makeFabric(1, 'Yandex'), makeFabric(2, 'Aqara')] });

    expect(screen.queryByText(/apps-no/)).not.toBeInTheDocument();
  });
});
