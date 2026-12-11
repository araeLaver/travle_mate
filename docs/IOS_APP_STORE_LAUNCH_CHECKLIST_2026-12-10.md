# iOS App Store 출시 준비 점검 및 실행 체크리스트

- **작성일**: 2026-12-10
- **대상 앱**: 두리메이트 (`com.doorimate.app`, EAS 프로젝트 `@downlab/fryndo`)
- **현재 상태**: iOS 코드·권한·Apple Sign-In 플러그인 기본 설정 완료 / EAS iOS 빌드 0건

---

## 1. 이미 준비 완료된 항목 (`travelmate-mobile/app.json`)

- [x] **Bundle Identifier**: `com.doorimate.app`
- [x] **Sign in with Apple**: `usesAppleSignIn: true` + `expo-apple-authentication` (`~8.0.8`) 설치 완료 (Apple Guideline 4.8 필수 요건)
- [x] **수출 규정 면제 설정**: `ITSAppUsesNonExemptEncryption: false` 설정 완료
- [x] **필수 한국어 권한 문구**: 위치(`NSLocationWhenInUseUsageDescription`), 카메라(`NSCameraUsageDescription`), 사진 라이브러리(`NSPhotoLibraryUsageDescription`), Face ID 설정 완료
- [x] **Universal Links**: `applinks:doorimate.co.kr`, `applinks:doorimate.com`
- [x] **정책 URL (라이브 운영 중)**:
  - 개인정보처리방침: `https://doorimate.co.kr/privacy`
  - 이용약관: `https://doorimate.co.kr/terms`
  - 계정 삭제 안내: `https://doorimate.co.kr/account-deletion`
- [x] **네이티브 Firebase iOS 의존성 없음**: `GoogleService-Info.plist` 없이 바로 iOS 빌드 가능

---

## 2. iOS 첫 빌드 전 사장님 확인·입력 필요 항목

1. **Apple Developer Program 가입 여부 (연 \$99)**
   - 개인 또는 법인 Apple Developer 계정이 활성화되어 있어야 `eas build --platform ios --profile production` 시 프로비저닝 프로파일·배포 인증서 자동 생성이 가능합니다.
2. **App Store Connect 앱 생성**
   - https://appstoreconnect.apple.com → **나의 앱 → 신규 앱**
   - 플랫폼: `iOS` / 번들 ID: `com.doorimate.app` / SKU: `com.doorimate.app` / 앱 이름: `두리메이트`
3. **`travelmate-mobile/eas.json`의 `submit.production.ios` 3개 값 입력**
   - `appleId`: Apple Developer 계정 이메일
   - `ascAppId`: App Store Connect 앱 정보에 표시되는 숫자 Apple ID
   - `appleTeamId`: Apple Developer 멤버십 10자리 Team ID

---

## 3. 실행 명령어 (Apple 계정 준비 완료 시)

```bash
cd travelmate-mobile

# 1) 프로덕션 IPA 빌드 (최초 1회는 Apple ID 2FA 로그인 필요)
eas build --platform ios --profile production

# 2) TestFlight / App Store Connect 자동 업로드
eas submit --platform ios --profile production --latest
```

---

## 4. App Store 심사 전 필수 최종 확인 3가지 (리젝 방지)

1. **Sign in with Apple 실동작 테스트 (TestFlight)**
   - Google 로그인을 제공하는 앱은 Apple 로그인이 실제 동작해야 심사 통과 가능 (Guideline 4.8).
2. **심사용 데모 계정 제공**
   - App Store Connect `앱 심사 정보`에 테스트용 로그인 계정(이메일/비밀번호) 기재 필수.
3. **계정 삭제(회원탈퇴) 앱 내 진입 경로 확인**
   - Apple Guideline 5.1.1(v)에 따라 앱 설정/프로필 화면에서 직접 계정 삭제가 가능해야 함 (이미 구현된 탈퇴 플로우 TestFlight에서 1회 확인).
