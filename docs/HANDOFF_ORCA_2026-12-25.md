# 두리메이트 (Fryndo) 현황 정리 & 오르카 IDE 기능개선 핸드오프

- **작성일**: 2026-12-25
- **기준 브랜치**: `codex/fryndo-public-beta-launch-20260706` (`https://github.com/araeLaver/travle_mate.git`)
- **웹 배포 레포**: `https://github.com/araeLaver/fryndo-web.git` (`main` → Vercel `https://doorimate.co.kr`)
- **백엔드 운영**: Koyeb `fryndo/api` (`https://fryndo-untab-f93a6aa7.koyeb.app/api`)

---

## 1. 양대 마켓 & 서비스 운영 현황

| 플랫폼 | 상태 | 버전 / 식별자 | 비고 |
| --- | --- | --- | --- |
| **Android (Google Play)** | **정식 출시 (LIVE)** | `1.0.0 (14)` / `com.doorimate.app` | [스토어 링크](https://play.google.com/store/apps/details?id=com.doorimate.app) 정상 노출 확인 (`2026-12-25`) |
| **iOS (App Store)** | **심사 대기 (`WAITING_FOR_REVIEW`)** | `1.0.0 (4)` / App ID `6845551739` | `2026-12-23` 재제출 (Guideline 4.8·2.1a 수정 반영), 결과 예상 `12/26~12/29` |
| **Web (`doorimate.co.kr`)** | **운영 중 (Vercel)** | `fryndo-web` `main` (`6e66d64`) | `shadcn/ui` + `lucide-react` 개편 반영 완료 |
| **Backend (`fryndo/api`)** | **운영 중 (HEALTHY)** | `8f463a0` | `StartupWarmupRunner` + `hikari.minimum-idle: 1` + `keep-api-warm.yml` |

---

## 2. 최근 완료된 웹 UI/UX 개편 내역 (`9b8a8a0` ~ `67cbab8`)

- **디자인 시스템 도입**: `shadcn/ui` 패턴(`button.tsx`, `badge.tsx`, `card.tsx`, `class-variance-authority`, `clsx`, `tailwind-merge`) + `lucide-react` 아이콘
- **AI 티 나는 스타일 제거**: 과한 그라데이션·유리 효과·이모지 남발 제거 → 에디토리얼 라이트 스톤/화이트 톤(`#f8f8f7`, `zinc-900`)으로 통일
- **개편 완료 파일**:
  - `travelmate-web/src/components/ui/{button,badge,card}.tsx`
  - `travelmate-web/src/components/SiteHeader.tsx` (공통 상단 네비게이션)
  - `travelmate-web/src/pages/Home.tsx` (2단 히어로 + 실제 남한산성 코스 미리보기 + 3단계 온보딩 가이드 + Android 정식 출시 배너)
  - `travelmate-web/src/pages/Quests.tsx` (원탭 추천 프리셋 4종 + 세로 타임라인 스팟 카드 + 1클릭 코스 공유/복사 + 카카오맵 길찾기)
  - `travelmate-web/src/pages/Groups.tsx` (`SiteHeader` + `shadcn/ui` 동행 모집 목록/필터)
  - `travelmate-web/src/pages/NFTMap.tsx` (GPS 위치·포인트 카드 + 반경 내 인증 가능 상태 + 아이콘 하단 탭바)
  - `travelmate-web/src/pages/NFTCollection.tsx` (`컬렉션` / `도감` / `업적` 탭 전면 리디자인)

---

## 3. 오르카 IDE에서 이어서 진행할 기능 개선 백로그

### P0 — 초기 사용자 전환율 & 체감 품질 개선 (웹)
1. **비로그인 첫 체험 흐름 강화**
   - `/quests`에서 로그인 없이도 코스 추천 → 장소 상세/카카오맵 길찾기 → 코스 저장(로컬 스토리지)까지 끊김 없이 체험 가능하게 점검
   - `/nft/map`에서 위치 권한 거부/PC 접속 시 "남한산성·경기광주 기본 위치로 미리보기" 토글 제공
2. **나머지 웹 페이지 `shadcn/ui` + `SiteHeader` 통일**
   - 대상: `Login.tsx`, `Register.tsx`, `Dashboard.tsx`, `GroupDetail.tsx`, `CreateGroup.tsx`, `Points.tsx`, `Leaderboard.tsx`, `Profile.tsx`
   - `Home.tsx`와 `Quests.tsx`의 인라인 `<header>`도 `SiteHeader` 컴포넌트로 교체해 중복 제거
3. **모바일 웹 반응형 하단 네비게이션**
   - `SiteHeader`가 `md` 미만에서 링크를 숨기고 있으므로, 모바일 웹 전역 하단 탭바(`홈 / 코스 / 지도 / 도감 / 동행`) 추가 검토

### P1 — 모바일 앱 v1.0.1 기능 개선 (`travelmate-mobile`)
1. **초기 사용자 온보딩 튜토리얼 (최초 실행 1회)**
   - 앱 설치 후 첫 진입 시 3장짜리 간단 안내("코스 고르기 → 카카오맵 출발 → 현장 GPS 배지 인증") 추가
2. **오프라인/느린 네트워크 UX 개선**
   - 최근 추천 코스 캐싱 및 로딩 스켈레톤 보강
3. **스토어 출시 반영**
   - iOS 승인 완료 시 웹/앱 내 "App Store 심사 중" 문구를 실제 App Store 다운로드 링크로 교체

### P2 — 운영·지식재산권 마감 일정
- **iOS 심사 모니터링**: `2026-12-26 ~ 12-29` 결과 확인 (승인 시 바로 스토어 링크 반영)
- **특허 출원 마감 (공지예외주장 1년 기한)**:
  - 1차 발명 (GPS 위변조 방지, `docs/PATENT_DISCLOSURE_GPS_ANTI_SPOOFING_2026-12-07.md`): **2027-01-09 (D-15)**
  - 2차 발명 (AI 주말 퀘스트 지역 치환, `docs/PATENT_DISCLOSURE_AI_QUEST_LOCAL_REPLACEMENT_2026-12-09.md`): **2027-01-25 (D-31)**

---

## 4. 개발·테스트·배포 명령어 메모

### 웹 검증 (`travelmate-web`)
```bash
cd travelmate-web
npx tsc --noEmit
npx eslint --max-warnings 0 src/components/SiteHeader.tsx src/pages/Home.tsx src/pages/Quests.tsx src/pages/Groups.tsx src/pages/NFTMap.tsx src/pages/NFTCollection.tsx
CI=true npm test -- --watchAll=false src/pages/Home.test.tsx src/pages/Quests.test.tsx src/pages/Groups.test.tsx src/pages/NFTCollection.test.tsx src/pages/GpsVerificationReport.test.tsx
```

### 웹 배포 (`araeLaver/fryndo-web` 동기화)
> **주의**: `.github` (`keep-api-warm.yml`), `.env`, `.DS_Store`는 반드시 제외할 것!
```bash
git clone --depth 1 https://github.com/araeLaver/fryndo-web.git /tmp/fryndo-web-sync
rsync -a --delete \
  --exclude='.git' --exclude='.github' --exclude='.env' --exclude='.DS_Store' \
  --exclude='node_modules' --exclude='build' --exclude='coverage' \
  travelmate-web/ /tmp/fryndo-web-sync/
cd /tmp/fryndo-web-sync
git add -A && git commit -m "chore(web): sync latest UI improvements" && git push origin main
```

### 보안 주의 (Git 커밋 절대 금지)
- `*.p8`, `*.p12`, `*.key`, `*.mobileprovision`, `credentials.json`, `google-play-service-account.json`, `*.aab`, `.env`
