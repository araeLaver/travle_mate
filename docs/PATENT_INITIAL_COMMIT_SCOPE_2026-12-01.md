# 특허 대리인 전달용 — 최초 커밋(2025-11-23) 범위 및 공지예외 타임라인 정리

작성일: 2026-12-01  
저장소: `araeLaver/travle_mate`  
기준 브랜치: `codex/fryndo-public-beta-launch-20260706`

---

## 1. 핵심 요약 (대리인 확인용)

| 구분 | 최초 공개 커밋 | 공개일 | 공지예외 출원 기한 (12개월) | 2025-11-23 최초 커밋 포함 여부 |
|---|---|---|---|---|
| **초기 기본 위치 조회** (`LocationController`, `LocationService`) | `f95b681` | 2025-11-23 | **경과 (2026-11-23)** | **포함** (단순 사용자 좌표 저장 및 반경 내 사용자 조회만 존재) |
| **제1 발명: GPS 위치 진위 판정 및 수집 코어** (`GpsVerificationService`, `NftCollectionService`, `CollectibleLocation`) | `1ff5aff67fcc4507beb2749f682d2f0e22ed4510` | **2026-01-09** | **2027-01-09 (D-39)** | **미포함** |
| **제2 발명: AI 여행 일정 / 퀘스트 생성** (`AiItineraryService`) | `7abdfb7` | **2026-01-25** | **2027-01-25 (D-55)** | **미포함** |
| **동반자 매칭 5요소 스코어링** (`CompanionMatchingService`) | `30ae5dc` | **2026-02-11** | **2027-02-11 (D-72)** | **미포함** |

> **입사 전 발명 증빙 (직무발명 구분용)**:
> 제1·제2 발명의 원형 커밋(`2026-01-09`, `2026-01-25`, `2026-02-11`) 및 1차 베타 커밋(`2026-08-19`, `c345cf9`)은 모두 **2026-11-16 이전**에 공개 저장소에 기록되어 있습니다.

---

## 2. 최초 커밋(`f95b681`, 2025-11-23)에 포함된 위치 관련 코드 범위

`f95b681`에 포함된 위치 관련 백엔드 파일은 아래 2개뿐이며, **부정 인증 판정·위험 점수·보상 연동·퀘스트 생성 로직은 전혀 포함되지 않았습니다.**

1. `travelmate-backend/src/main/java/com/travelmate/controller/LocationController.java` (59줄)
   * 단순 위치 좌표 업데이트 및 주변 사용자 조회 API.
2. `travelmate-backend/src/main/java/com/travelmate/service/LocationService.java` (181줄)
   * 사용자 현재 위도/경도 저장 및 단순 거리 기반 주변 사용자 조회.
3. 프론트엔드: `travelmate-web/src/services/locationService.ts` (512줄), `debugLocationService.ts` (101줄) — 브라우저 Geolocation 래퍼.

---

## 3. 제1 발명(2026-01-09 공개 + 2026-12-01 고도화) 청구항 집중 포인트

2025-11-23 선행기술과 명확히 구분되며, 2027-01-09 공지예외 기한 내에 출원할 제1 발명의 기술적 구성:

1. **다층 위험 점수 기반 위치 진위 판정 (`GpsVerificationService`)**
   * Mock Location(모의 위치) 탐지, GPS 정확도 임계값, Haversine 반경 검증, 분산 저장소(`LocationHistoryStore`/Redis) 기반 순간이동(10km/60초) 및 비정상 속도(180km/h) 탐지, 기기 변경 탐지, 단시간 연속 수집 탐지.
2. **2026-12-01 신규 강화 실시예 (선행 공개 대비 진보성 보강)**
   * **누락 신호(null) 무검사 통과 차단**: `gpsAccuracy` 또는 `isMockLocation` 신호가 누락된 클라이언트 요청에 위험 점수를 자동 가산하여 우회 차단.
   * **보상 가치(희귀도) 연동 동적 위험 임계값**: 장소의 보상 가치(`COMMON`, `RARE`, `EPIC`, `LEGENDARY`)에 따라 허용 위험 점수 임계값과 요구 GPS 정확도를 차등 적용 (고보상·현금성 스탬프일수록 엄격 판정).
   * **단말 확장 신호 수집 및 판정 로그 영속화 (`gps_verification_logs`, Flyway `V12`)**: 판정 결과, 위험 점수, 상세 사유, 정확도·속도·고도·제공자·기기 ID 원본 신호를 DB에 영구 기록해 오탐률/검출률 계측 및 지자체 감사 리포트 근거 제공.

---

## 4. 제2 발명(2026-01-25 공개 + 2026-12-01 고도화) 청구항 집중 포인트

* **검증 DB 기반 AI 주말 퀘스트 생성 + 제약 위반 항목 국소 치환 (`WeekendQuestService`)**
  * 생성 모델이 장소를 임의 생성(Hallucination)하지 않고, 검증된 수집지 DB(`collectible_locations`)에서만 후보를 구성.
  * 총 소요시간·이동거리·카테고리/테마 제약을 규칙 검증기로 검사한 뒤, **제약을 위반한 단일 스팟만 동일 권역·동일 테마의 규칙 기반 후보로 국소 치환(Local Replacement)**하여 전체 재생성 없이 응답 안정성과 비용 효율 확보.
