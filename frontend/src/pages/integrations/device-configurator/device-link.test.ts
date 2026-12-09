import { deviceLink } from './device-link';

describe('deviceLink', () => {
  it.each([
    { did: undefined, pid: undefined, link: '/integrations/device-configurator' },
    { did: 'c57426fe-2612-ab', pid: undefined, link: '/integrations/device-configurator/c57426fe-2612-ab' },
    { did: 'c57426fe-2612-ab', pid: 2, link: '/integrations/device-configurator/c57426fe-2612-ab?pid=2' },
    { did: undefined, pid: 2, link: '/integrations/device-configurator' },
  ])('is $link for the device $did and the part $pid', ({ did, pid, link }) => {
    expect(deviceLink(did, pid)).toBe(link);
  });
});
