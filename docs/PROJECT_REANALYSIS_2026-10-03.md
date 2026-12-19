# 프로젝트 재분석 — 2026-10-03

## Git 최신화

- `git fetch --prune origin` 및 `git pull --ff-only` 완료. 현재 브랜치는 원격의 모든 커밋을 포함하며 새로 적용할 커밋은 없었다.
- 작업 브랜치: `codex/fryndo-public-beta-launch-20260706`, HEAD: `67a6231`.
- upstream 대비 로컬 커밋 2개 앞섬: 다크모드 제목 색상 수정, Koyeb 수동 배포 문서 정정.
- `origin/main` 대비 현재 HEAD는 81개 커밋 앞서고 뒤처진 커밋은 없다. 로컬 main은 origin/main보다 3개 뒤처져 있으나 현재 작업 브랜치를 유지했다.
- 기존 수정 파일 13개와 미추적 파일 9개를 보존했다. 임의 커밋, 푸시, 브랜치 전환, 배포는 수행하지 않았다.

## 구조와 기능

여행 동반자 서비스 두리메이트이며 디렉터리와 코드에는 TravelMate/Fryndo 이름이 함께 남아 있다.

| 구성 | 구현 | 역할 |
|---|---|---|
| travelmate-backend | Java 17 기준, Spring Boot 3.4.13, JPA/Security/WebSocket | 인증, 그룹, 매칭, 채팅, 신고·차단, 일정, 결제, NFT API |
| travelmate-web | React 18, TypeScript, CRA/CRACO, React Query, Zustand | 공개 페이지, 사용자 기능, 관리 화면 |
| travelmate-mobile | Expo 54, React 19.1, React Native 0.81.5 | Android/iOS 앱, 위치·카메라·알림 |
| travelmate-shared / blockchain | Maven 공유 모듈 / 블록체인 코드 | 공통 코드와 NFT 관련 구현 |

운영 데이터베이스는 PostgreSQL이며 production은 Flyway V1~V10과 `ddl-auto: validate`를 사용한다. 개발과 테스트는 별도 프로파일이다. Redis 및 블록체인 등은 환경 설정에 따라 활성화된다. 코드에 기능이 있다는 사실만으로 운영에서 해당 기능이 활성화되거나 정상 작동한다고 판단할 수는 없다.

## 이번 검증

| 검사 | 결과 |
|---|---|
| API 정적 계약 검사 | 통과: 클라이언트 호출 271개 / 백엔드 경로 320개, 필수 본문 83개 및 본문 형태 32개 검사 |
| 웹 TypeScript 검사 | `tsc --noEmit` 통과 |
| 모바일 TypeScript 검사 | `npm run type-check` 통과 |
| 백엔드 파일 업로드 단위 테스트 | 27개 통과, 실패·오류 0개 |
| 기존 변경의 공백 오류 | `git diff --check` 통과 |
| 공개 웹 | https://doorimate.co.kr HTTP 200, 약 0.65초 |
| 백엔드 및 DB 상태 | https://fryndo-untab-f93a6aa7.koyeb.app/api/health HTTP 200, status UP / database UP, 약 0.79초 |

백엔드는 최초 샌드박스 요청에서 20초·45초 시간 초과가 있었고, 샌드박스 밖 재확인에서 정상 응답했다. 네트워크 제한과 절전 복귀 중 어느 요인이 최초 실패를 일으켰는지는 이 결과만으로 확정할 수 없다. 전체 테스트, production 빌드, 실제 기기의 로그인·채팅·결제 시나리오는 이번에 검증하지 않았다. MetricsServiceTest 파일은 없으므로 메트릭 변경의 단위 검증은 포함하지 않는다.

## 남은 작업과 우선순위

1. **로컬 변경 정리:** 프로필 이미지 저장, 메트릭 활성화 조건, 모바일 프로필·채팅·설정과 웹 레이아웃 변경이 미커밋 상태다. 변경 목적별로 검토하고 사용자 흐름을 검증한 후 커밋해야 한다.
2. **문서 정합성:** README는 이전 Koyeb 주소와 Fryndo 이름을 사용하지만 운영 문서는 doorimate.co.kr과 fryndo-untab-f93a6aa7.koyeb.app을 사용한다. 기준 이름과 URL을 통일해야 한다.
3. **모바일 API 설정:** 환경변수 → Expo extra 설정 → 기본 URL 순서로 API 주소를 선택한다. production 기본값은 `https://api.doorimate.com`이므로 릴리스 빌드에 실제 운영 주소가 주입되는지 확인해야 한다.
4. **출시 상태 재확인:** LAUNCH_REPORT/LAUNCH_TODO는 9월 20일 기준으로 테스터 모집 및 Play Console 선언을 남은 작업으로 적는다. 현재 완료 여부는 Play Console을 조회하지 않아 확인되지 않았다.
5. **배포 절차 구분:** CD 워크플로는 GHCR 이미지와 릴리스를 게시한다. 백엔드 production 배포는 RUNBOOK에 명시된 `koyeb deploy . fryndo/api` 수동 절차이며 이번 최신화는 배포를 수행하지 않았다.

현재 확인된 범위에서는 타입 및 API 연결의 정적 검증은 통과했고 웹·백엔드 상태 URL도 응답한다. 출시 준비 완료를 판단하려면 미커밋 변경의 실제 사용자 흐름과 스토어 상태를 추가 확인해야 한다.
