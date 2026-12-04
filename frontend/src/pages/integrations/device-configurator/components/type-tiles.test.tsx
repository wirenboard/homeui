// @vitest-environment happy-dom
import { render, screen } from '@/test/render';
import { typeShortName } from '../utils';
import { TypeTiles } from './type-tiles';

describe('TypeTiles', () => {
  it('hides the hidden types and the energy section that is left empty', () => {
    render(<TypeTiles onPick={vi.fn()} />);

    expect(screen.getByRole('button', { name: typeShortName('switch') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: typeShortName('sensor.smoke') })).toBeNull();
    expect(screen.queryByRole('button', { name: typeShortName('setting.number') })).toBeNull();
    expect(screen.queryByText('configurator.categories.energy')).toBeNull();
  });
});
