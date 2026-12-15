// @vitest-environment happy-dom
import type { MatterBridgeFabric } from '@/stores/matter-bridge';
import { NOW } from '@/stores/matter-bridge/fixtures';
import { fireEvent, render, screen } from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import { makeController, makeFabric } from '../../fixtures';
import { factIn, sectionOf } from '../../test-helpers';
import { FabricDetails } from './fabric-details';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

const showDetails = (fabric: MatterBridgeFabric) => render(
  <FabricDetails fabric={fabric} now={NOW} isChecking={false} onCheck={vi.fn()} />,
);

const versionOf = (matter: { version: string | null; data_model_revision: number | null;
  interaction_model_revision: number | null; }) => {
  showDetails(makeFabric(2, 'Aqara', { controllers: [makeController({ matter })] }));
  return factIn(sectionOf('matter-bridge.labels.controller'), 'matter-bridge.labels.fact-matter');
};

describe('FabricDetails', () => {
  it('says an app of an unknown vendor paired the fabric, its vendor id in brackets', () => {
    showDetails(makeFabric(2, 'Aqara', { paired_via: { by: 'fabric', vendor_id: 0x1381, vendor_name: null } }));

    expect(factIn(sectionOf('matter-bridge.labels.section-pairing'), 'matter-bridge.labels.fact-paired-via'))
      .toBe('matter-bridge.labels.via-fabric-unknown(id=0x1381)');
  });

  it.each([
    {
      matter: { version: '1.4.1', data_model_revision: 18, interaction_model_revision: null },
      shown: '1.4.1matter-bridge.labels.matter-revisions(data=18|interaction=matter-bridge.labels.unknown)',
    },
    { matter: { version: '1.4.1', data_model_revision: null, interaction_model_revision: null }, shown: '1.4.1' },
  ])('shows the revisions under the Matter version only when the controller told one: $shown', ({
    matter, shown,
  }) => {
    expect(versionOf(matter)).toBe(shown);
  });

  it('copies the revisions in brackets after the Matter version', () => {
    vi.mocked(copyToClipboard).mockClear();
    showDetails(makeFabric(2, 'Aqara', { controllers: [makeController()] }));

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }));

    expect(vi.mocked(copyToClipboard).mock.calls[0][0].split('\n')).toContain(
      'matter-bridge.labels.fact-matter: 1.4.1 (matter-bridge.labels.matter-revisions(data=18|interaction=12))',
    );
  });
});
