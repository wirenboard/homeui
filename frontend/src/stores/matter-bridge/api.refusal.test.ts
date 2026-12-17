import { refusalOf } from './api';
import { refusedWith } from './fixtures';

vi.mock('@/utils/request', () => import('@/test/mocks/request'));

const answered = (status: number, data: unknown) => (
  Object.assign(new Error(String(status)), { response: { status, data } })
);

describe('refusalOf', () => {
  it('takes the code and the phrase the bridge refused with', () => {
    expect(refusalOf(refusedWith('pairing_now', 409, 'an app is pairing right now')))
      .toEqual({ code: 'pairing_now', error: 'an app is pairing right now' });
  });

  it.each([
    { name: 'no answer at all', error: new Error('Network Error') },
    { name: 'a page of nginx with the bridge down', error: answered(502, '<html>Bad Gateway</html>') },
    { name: 'an answer with no code', error: answered(500, {}) },
  ])('calls $name a fault of the bridge', ({ error }) => {
    expect(refusalOf(error)).toEqual({ code: 'failed', error: null });
  });
});
