# 웹 가입·로그인 기능 테스트 — 2026-10-05

## 결론

운영 웹 https://doorimate.co.kr 에서 구글·카카오·네이버 로그인과 이메일 가입의 정상 동작을 확인하지 못했다. 실제 진입 단계에서 장애를 재현했으므로 정식 서비스 준비 완료로 판단할 수 없다. 자동 테스트 통과와 운영 기능 성공을 분리해야 한다.

## 운영 브라우저 결과

| 기능 | 실제 결과 | 판정 |
|---|---|---|
| Google 로그인·가입 버튼 | 제공자 화면에 `The OAuth client was not found.`, `401 invalid_client` 표시 | 실패 |
| Kakao 로그인·가입 버튼 | 앱 화면에 `window.Kakao.Auth.login is not a function` 표시 | 실패 |
| Naver 로그인·가입 버튼 | 네이버 오류 페이지로 이동, URL에 `invalid_request` / `client info invalid.` | 실패 |
| 이메일 가입 입력 | 닉네임·이메일·비밀번호·확인 입력 가능, 비밀번호 강도와 일치 안내 표시 | 입력 UI 확인 |
| 이메일·닉네임 중복 확인 | `Unexpected token '<'` JSON 파싱 오류, 화면에 중복 확인 실패 표시 | 실패; 가입 완료 진행 불가 |
| 운영 API 경로 | 가입 화면이 `/[SENSITIVE]/users/check-email`, `/[SENSITIVE]/users/check-nickname`을 실제 호출 | 잘못된 빌드 설정 |
| 같은 origin의 `/api/health`, `/api/users/check-*` | HTTP 200이나 JSON 대신 SPA HTML 응답 | API 연결 성공으로 볼 수 없음 |

`[SENSITIVE]`는 보고서의 비밀값 마스킹 표시가 아니다. 브라우저에서 실제 요청 URL에 해당 문자열이 포함되는지 boolean 검사로 확인했다. 로컬 `.vercel/.env.production.local`에도 API·OAuth 설정이 같은 placeholder 상태다. 로컬 `.env`에는 별도 값이 있으나 그 값의 유효성이나 현재 제공자 설정 일치 여부까지 확인한 것은 아니다. 운영 값 복구 전에는 인증 성공을 보장할 수 없다.

실제 제공자 계정 로그인·동의, 신규 소셜 계정 생성, 기존 계정 재로그인, 계정 연결, 토큰 갱신, 로그인 이후 그룹·매칭·채팅·결제·AI·푸시 흐름은 운영 인증 진입 장애 때문에 끝까지 검증하지 못했다. 테스트 입력을 통해 가입된 계정은 확인되지 않았다.

## 로컬 수정

- Kakao JavaScript SDK 2.7.4에 없는 `Auth.login` 대신 `Auth.authorize`를 사용하도록 변경했다. 로그인·가입 페이지는 인가 코드 콜백을 통해 백엔드 코드 교환 및 자동 가입 경로를 이용한다.
- Kakao 인가 요청에 한 번만 소비하는 state와 현재 origin의 `/auth/callback`을 전달한다. 키가 비어 있으면 SDK 초기화를 중단한다.
- Naver 콜백은 브라우저가 검증한 원래 state를 서버에 전달한다. 서버는 기존 고정값 `state=naver` 대신 요청 state를 토큰 교환에 사용한다. 없는 state는 외부 요청 전에 거부하고 코드·secret 등 query 값을 URI 인코딩한다.
- SDK v2 authorize 호출, 일회성 state, 키 누락, Kakao 코드 콜백, Naver state 전달과 특수문자 인코딩에 대한 회귀 테스트를 추가했다.

위 수정은 로컬 작업이며 커밋·푸시·운영 배포나 제공자 콘솔 설정 변경은 하지 않았다. 기존 사용자 작업은 유지했다.

## 자동 검증 결과

| 검사 | 결과 |
|---|---|
| 웹 전체 Jest | 57개 suite 통과, 606개 테스트 통과, 기존 1개 skip |
| 백엔드 전체 Maven | 1,128개 테스트 통과, 실패·오류 0 |
| 웹 TypeScript | `tsc --noEmit` 통과 |
| 웹 production build | `npm run build` 성공 |
| API 정적 계약 검사 | 클라이언트 호출 271개 / 서버 경로 320개 검사 통과 |
| diff 공백 검사 | `git diff --check` 통과 |

백엔드는 샌드박스 실행에서 Mockito/JVM 에이전트 attach 초기화 오류가 발생했다. 샌드박스 밖에서 전체 테스트를 재실행해 최종 1,128개 통과를 확인했다. 이 환경 오류를 운영 기능 장애로 분류하지 않는다. 단위·컴포넌트 테스트 상당수는 외부 제공자/API를 mock하므로 운영 인증 성공을 증명하지 않는다.

## 다음 검증에 필요한 작업

1. Vercel production의 API/WS 주소 및 Google·Kakao·Naver 설정에서 placeholder를 제거하고 실제 설정값을 복구한다.
2. 제공자 콘솔에서 운영 origin과 callback, 클라이언트 활성화, 필요한 동의 항목을 확인한다. Kakao는 웹 JavaScript 키와 서버 REST 키를 구분한다.
3. 백엔드의 제공자 ID·secret 및 CORS/cookie 설정을 확인한다. 웹·백엔드 수정과 환경값을 반영한 배포가 필요하다.
4. 재배포 후 네 제공자의 신규 가입·기존 계정 로그인·로그아웃·새로고침 세션 복구·중복 이메일·취소·오류 시나리오를 브라우저에서 재실행한다. 실제 소셜 인증 완료에는 테스트 계정 로그인·동의가 필요하다.
5. 인증이 통과하면 두 계정으로 매칭 요청/수락, 그룹 가입, 실시간 채팅, 신고/차단, 프로필 변경, 탈퇴를 운영 환경에서 검증한다. 결제·AI·푸시는 해당 설정과 테스트 환경을 별도로 확인한다.

## 증거

- [Google 로그인 오류](evidence/auth-2026-10-05/doorimate-google-login-failure.png)
- [Kakao 로그인 오류](evidence/auth-2026-10-05/doorimate-kakao-login-failure.png)
- [Naver 로그인 오류](evidence/auth-2026-10-05/doorimate-naver-login-failure.png)
- [이메일 가입 중복 확인 오류](evidence/auth-2026-10-05/doorimate-email-signup-failure.png)
- [Google 가입 오류](evidence/auth-2026-10-05/doorimate-google-signup-failure.png)
- [Kakao 가입 오류](evidence/auth-2026-10-05/doorimate-kakao-signup-failure.png)
- [Naver 가입 오류](evidence/auth-2026-10-05/doorimate-naver-signup-failure.png)

공식 연동 문서: [Kakao JavaScript 로그인](https://developers.kakao.com/docs/ko/kakaologin/js), [Naver 로그인 API](https://developers.naver.com/docs/login/api/api.md).
