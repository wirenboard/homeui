// @vitest-environment happy-dom
import { render, screen } from '@/test/render';
import { cutName, nameLength } from '../utils';
import { NameLength } from './name-length';

describe('cutName / nameLength', () => {
  it('counts the characters as the field does, spaces included, '
    + 'and cuts the name to 16 without a trailing space', () => {
    expect([nameLength(' Розетка '), nameLength('Lamp')]).toEqual([9, 4]);
    expect([
      cutName('Розетка у телевизора в гостиной'),
      cutName('Движение в коридоре'),
      cutName('a'.repeat(40)),
      cutName('Свет в гостиной и'),
      cutName('Торшер'),
    ]).toEqual(['Розетка у телеви', 'Движение в корид', 'a'.repeat(16), 'Свет в гостиной', 'Торшер']);
  });
});

describe('NameLength', () => {
  it('shows a grey counter below 16 characters, the limit in red at 16 and the cut name in red past them', () => {
    const { container, rerender } = render(<NameLength name={'я'.repeat(15)} />);
    expect(container.querySelector('.configurator-nameLength')?.className).not.toContain('Over');
    expect(screen.getByText('15/16')).toBeTruthy();
    expect(screen.queryByText('configurator.labels.name-limit')).toBeNull();

    rerender(<NameLength name={'я'.repeat(16)} />);
    expect(container.querySelector('.configurator-nameLength')?.className).toContain('configurator-nameLengthOver');
    expect(screen.getByText('16/16')).toBeTruthy();
    expect(screen.getByText('configurator.labels.name-limit')).toBeTruthy();

    rerender(<NameLength name="Розетка у телевизора в гостиной" />);
    expect(container.querySelector('.configurator-nameLength')?.className).toContain('configurator-nameLengthOver');
    expect(screen.getByText('31/16')).toBeTruthy();
    expect(screen.getByText('configurator.labels.name-long')).toBeTruthy();
  });

  it('shows nothing for a name that fits when the counter is off, and the warning once it is long', () => {
    const { container, rerender } = render(<NameLength name="Торшер" isCounterShown={false} />);
    expect(container.innerHTML).toBe('');

    rerender(<NameLength name="Розетка у телевизора в гостиной" isCounterShown={false} />);
    expect(screen.getByText('31/16')).toBeTruthy();
  });
});
