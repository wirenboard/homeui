import { rebind } from './catalog';

describe('rebind', () => {
  it('moves the first bound channel to the given role and keeps the other roles the new type has', () => {
    expect(rebind({ contact: 'z/contact', battery: 'z/battery' }, 'sensor.open', 'sensor.water_leak', 'leak'))
      .toEqual({ leak: 'z/contact', battery: 'z/battery' });
  });

  it('takes the first bound channel in the order of the old type roles and drops roles the new type lacks', () => {
    expect(rebind({ brightness: 'd/level', on_off: 'd/K1' }, 'light', 'switch.relay', 'on_off'))
      .toEqual({ on_off: 'd/K1' });
  });

  it('gives an empty binding for a row with nothing bound', () => {
    expect(rebind({}, 'sensor.open', 'sensor.water_leak', 'leak')).toEqual({});
  });
});
