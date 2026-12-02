// @vitest-environment happy-dom
import { render, screen } from '@/test/render';
import { typeName } from '../utils';
import { TypeTiles } from './type-tiles';

describe('TypeTiles', () => {
  it('hides the hidden types and the energy section that is left empty', () => {
    render(<TypeTiles onPick={vi.fn()} />);

    expect(screen.getByRole('button', { name: typeName('switch') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: typeName('smoke_sensor') })).toBeNull();
    expect(screen.queryByRole('button', { name: typeName('number_setting') })).toBeNull();
    expect(screen.queryByText('configurator.categories.energy')).toBeNull();
  });
});
