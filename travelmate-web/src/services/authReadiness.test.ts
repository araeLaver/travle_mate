import { waitForAuthServer } from './authReadiness';
describe('auth server wakeup', () => {
  const originalFetch = global.fetch;
  const originalTimeout = AbortSignal.timeout;
  beforeEach(() => {
    jest.useFakeTimers();
    global.fetch = jest.fn();
    AbortSignal.timeout = jest.fn(() => new AbortController().signal);
  });
  afterEach(() => {
    global.fetch = originalFetch;
    AbortSignal.timeout = originalTimeout;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });
  it('waits for a sleeping server using health GET requests', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true });
    const waiting = waitForAuthServer();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    jest.runOnlyPendingTimers();
    await waiting;
    expect(fetch).toHaveBeenCalledTimes(2);
    expect((fetch as jest.Mock).mock.calls.every(([url]) => url.endsWith('/health/ready'))).toBe(
      true
    );
  });
  it('stops with a readable error when the server stays unavailable', async () => {
    (fetch as jest.Mock).mockResolvedValue({ ok: false, status: 504 });
    jest
      .spyOn(Date, 'now')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValue(150001);
    const waiting = waitForAuthServer();
    waiting.catch(() => undefined);
    for (let i = 0; i < 10; i++) await Promise.resolve();
    jest.runOnlyPendingTimers();
    await expect(waiting).rejects.toThrow('서버를 준비하는 데 시간이 걸리고 있습니다.');
  });
  it('shares in-flight readiness and checks again for a later authentication request', async () => {
    let resolve!: (response: { ok: boolean }) => void;
    (fetch as jest.Mock).mockImplementationOnce(
      () =>
        new Promise(done => {
          resolve = done;
        })
    );
    const first = waitForAuthServer();
    const second = waitForAuthServer();
    expect(first).toBe(second);
    expect(fetch).toHaveBeenCalledTimes(1);
    resolve({ ok: true });
    await Promise.all([first, second]);
    (fetch as jest.Mock).mockResolvedValueOnce({ ok: true });
    await waitForAuthServer();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('does not proceed when DB readiness returns 503 even though the app is running', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true });
    const waiting = waitForAuthServer();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(fetch).toHaveBeenCalledTimes(1);
    jest.runOnlyPendingTimers();
    await waiting;
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('rejects a configuration error without retrying and releases the shared request', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 404 });
    await expect(waitForAuthServer()).rejects.toThrow('서버 연결');
    expect(fetch).toHaveBeenCalledTimes(1);
    (fetch as jest.Mock).mockResolvedValueOnce({ ok: true });
    await waitForAuthServer();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
