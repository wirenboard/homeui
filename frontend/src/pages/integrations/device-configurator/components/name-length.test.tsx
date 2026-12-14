// @vitest-environment happy-dom
import { render, screen } from '@/test/render';
import { cutName, nameBytes } from '../utils';
import { NameLength } from './name-length';

describe('cutName / nameBytes', () => {
  it('counts the bytes of the trimmed name and cuts it at 32 bytes on whole characters, '
    + 'dropping a trailing space', () => {
    expect([nameBytes(' Розетка '), nameBytes('Lamp')]).toEqual([14, 4]);
    expect([
      cutName('Розетка у телевизора в гостиной'),
      cutName('Движение в коридоре'),
      cutName('a'.repeat(40)),
      cutName(`a${'я'.repeat(20)}`),
      cutName('Торшер'),
    ]).toEqual(['Розетка у телевиз', 'Движение в коридо', 'a'.repeat(32), `a${'я'.repeat(15)}`, 'Торшер']);
  });
});

describe('NameLength', () => {
  it('shows a grey counter for a name that fits and a red one with the cut name for a long one', () => {
    const { container, rerender } = render(<NameLength name="Торшер" />);
    expect(container.querySelector('.configurator-nameLength')?.className).not.toContain('Over');
    expect(screen.getByText('12/32')).toBeTruthy();

    rerender(<NameLength name="Розетка у телевизора в гостиной" />);
    expect(container.querySelector('.configurator-nameLength')?.className).toContain('configurator-nameLengthOver');
    expect(screen.getByText('58/32')).toBeTruthy();
    expect(screen.getByText('configurator.labels.name-long')).toBeTruthy();
  });

  it('shows nothing for a name that fits when the counter is off, and the warning once it is long', () => {
    const { container, rerender } = render(<NameLength name="Торшер" isCounterShown={false} />);
    expect(container.innerHTML).toBe('');

    rerender(<NameLength name="Розетка у телевизора в гостиной" isCounterShown={false} />);
    expect(screen.getByText('58/32')).toBeTruthy();
  });
});
