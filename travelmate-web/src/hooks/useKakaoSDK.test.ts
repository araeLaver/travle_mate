import { act, renderHook } from '@testing-library/react';
import { consumeOAuthState } from '../services/oauthState';

describe('Kakao SDK v2 login', () => {
  const originalKey = process.env.REACT_APP_KAKAO_APP_KEY;

  afterEach(() => {
    delete window.Kakao;
    sessionStorage.clear();
    if (originalKey === undefined) delete process.env.REACT_APP_KAKAO_APP_KEY;
    else process.env.REACT_APP_KAKAO_APP_KEY = originalKey;
  });

  const loadHook = () => {
    const react = jest.requireActual('react');
    let hook: typeof import('./useKakaoSDK').useKakaoSDK;
    jest.isolateModules(() => {
      jest.doMock('react', () => react);
      hook = require('./useKakaoSDK').useKakaoSDK;
    });
    return hook!;
  };

  it('uses authorize with a callback URI and one-time state on a v2 SDK without Auth.login', async () => {
    process.env.REACT_APP_KAKAO_APP_KEY = 'test-javascript-key';
    const authorize = jest.fn();
    window.Kakao = {
      init: jest.fn(),
      isInitialized: () => true,
      Auth: { authorize, logout: jest.fn(), getAccessToken: () => null },
    };
    const { result } = renderHook(loadHook());

    await act(async () => result.current.login());

    expect(authorize).toHaveBeenCalledTimes(1);
    const request = authorize.mock.calls[0][0];
    expect(request.redirectUri).toBe('http://localhost/auth/callback');
    expect(consumeOAuthState(request.state)).toBe('kakao');
    expect(consumeOAuthState(request.state)).toBeNull();
  });

  it('does not initialize or authorize when the JavaScript key is missing', async () => {
    delete process.env.REACT_APP_KAKAO_APP_KEY;
    const { result } = renderHook(loadHook());
    expect(result.current.isInitialized).toBe(false);
    expect(result.current.error).toBe('카카오 로그인이 설정되지 않았습니다.');
    await expect(result.current.login()).rejects.toThrow('초기화되지 않았습니다');
  });
});
