# DESIGN.md — 두리메이트 (Doorimate) Design System

> **참고 벤치마크**: 토스(TDS)의 명쾌한 정보 위계와 여백 + 당근(SEED)의 따뜻한 로컬 친화성 + 에어비앤비의 여행 에디토리얼 감성.
> 웹(`travelmate-web`)과 모바일(`travelmate-mobile`), 그리고 오르카 IDE의 모든 향후 UI 작업은 이 문서를 단일 디자인 기준으로 따른다.

---

## 1. Brand Essence & Visual Direction

- **한 줄 정체성**: "이번 주말 어디 갈지 30초 만에 정하고, 직접 가서 노는 로컬 여행 앱"
- **지향하는 톤**: 따뜻하고 명쾌한 **한국형 컨슈머 앱 (Korean Consumer App)**
  - 정보는 토스처럼 한눈에 읽히고, 색감은 당근처럼 친근하며, 카드는 iOS 네이티브처럼 매끄럽다.
- **절대 금지 (Anti-Patterns — AI 티 나는 요소 제거)**:
  - ❌ 보라·파랑 AI 그라데이션(`#4A3AFF`, `purple-500 → indigo-600`, mesh glow)
  - ❌ 과도한 글래스모피즘(`backdrop-blur-xl` 카드 남발)
  - ❌ 1px 진한 회색 테두리로 둘러싼 개발자 대시보드형 박스
  - ❌ 이모지 남발 (`🚀`, `✨`, `🔥`, `📍` 반복) → `lucide-react` / 선형 벡터 아이콘 사용
  - ❌ "AI가 분석한 초개인화 퀘스트" 같은 모호한 AI 마케팅 문구 → 일상 한국어 사용

---

## 2. Color System (Semantic Tokens)

### Brand & Accent
| Token | Hex | 용도 |
| --- | --- | --- |
| `brand.primary` | `#FF5A26` | 핵심 CTA 버튼, 활성 탭, 브랜드 포인트 (Warm Coral Orange) |
| `brand.primaryHover` | `#E84A18` | Primary hover/pressed |
| `brand.primarySoft` | `#FFF1EC` | 뱃지·칩 활성 배경, 아이콘 컨테이너 틴트 |
| `brand.primaryText` | `#D94111` | `primarySoft` 위의 강조 텍스트 |
| `brand.darkPrimary` | `#FF7A4D` | 다크모드 Primary (텍스트는 `#121418`) |

### Neutral & Surfaces (Toss TDS 톤)
| Token | Hex | 용도 |
| --- | --- | --- |
| `surface.canvas` | `#F4F5F7` | 페이지 기본 배경 (흰 카드가 테두리 없이 또렷하게 분리됨) |
| `surface.card` | `#FFFFFF` | 메인 카드, 시트, 모달 표면 |
| `surface.subtle` | `#F2F4F6` | 보조 버튼, 입력 필드 배경, 비활성 칩 |
| `surface.divider` | `#ECEEF2` | 섹션 구분선 (1px, 최소 사용) |
| `ink.primary` | `#191F28` | 제목, 핵심 수치 (순수 `#000` 대신 부드러운 딥 네이비-차콜) |
| `ink.secondary` | `#4E5968` | 본문, 설명 문구 |
| `ink.muted` | `#8B95A1` | 메타정보, 날짜, 보조 캡션 |
| `ink.placeholder` | `#B0B8C1` | 입력창 플레이스홀더 |

### Semantic & Rarity
| Token | Hex | 용도 |
| --- | --- | --- |
| `semantic.success` | `#059669` / bg `#ECFDF5` | GPS 인증 완료, 모집중, 정식 출시 |
| `semantic.warning` | `#D97706` / bg `#FFFBEB` | 주의, 전설 배지 |
| `semantic.danger` | `#E11D48` / bg `#FFF1F2` | 오류, 탈퇴, 삭제 |
| `rarity.common` | `#6B7684` | 일반 배지 |
| `rarity.rare` | `#3182F6` | 레어 배지 (Toss Blue) |
| `rarity.epic` | `#7C3AED` | 에픽 배지 |
| `rarity.legendary` | `#F59E0B` | 전설 배지 |
| `kakao.bg` | `#FEE500` / text `#191600` | 카카오맵 길찾기 버튼 |

---

## 3. Typography (Pretendard First)

- **기본 서체**: `'Pretendard Variable', 'Pretendard', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif`
- **숫자 정렬**: 거리(`1.2km`), 포인트(`+1,000P`), 시간(`4시간`)에는 `font-variant-numeric: tabular-nums` 적용
- **타입 스케일**:
  - **Hero Title**: `32px ~ 42px`, Weight `800`, Line-height `1.26`, Letter-spacing `-0.03em`
  - **Section Title**: `22px ~ 24px`, Weight `700`, Line-height `1.35`, Letter-spacing `-0.025em`
  - **Card Title**: `16px ~ 17px`, Weight `700`, Line-height `1.4`, Letter-spacing `-0.02em`
  - **Body**: `15px`, Weight `400/500`, Line-height `1.6`, Letter-spacing `-0.01em`
  - **Caption / Meta**: `12px ~ 13px`, Weight `500`, Color `#8B95A1`

---

## 4. Radius, Spacing & Elevation

- **카드 라운드**: `20px ~ 22px` (`rounded-[22px]` — iOS 스쿼클 감성)
- **버튼 라운드**: `14px` (`rounded-[14px]`), Pill 칩은 `9999px` (`rounded-full`)
- **카드 그림자**: 진한 테두리 대신 얕고 넓은 그림자 사용
  - Default: `0 2px 12px rgba(25, 31, 40, 0.04)` + `1px solid rgba(25, 31, 40, 0.04)`
  - Hover: `0 8px 24px rgba(25, 31, 40, 0.08)` + `translateY(-2px)`
- **섹션 여백**: 섹션 간 최소 `48px ~ 64px`, 카드 내부 패딩 `20px ~ 24px` (답답하지 않은 토스형 여백)

---

## 5. Component Grammar

1. **Primary CTA Button**: `#FF5A26` 배경 + `#FFFFFF` 텍스트, 높이 `48px` (모바일 `54px`), `rounded-[14px]`, 눌림 효과 `active:scale-[0.97]`.
2. **Secondary Button**: `#F2F4F6` 배경 + `#191F28` 텍스트 (테두리 없음).
3. **Interactive Filter Chip**: 비활성 `#FFFFFF` + 연한 테두리, 활성 `#FFF1EC` 배경 + `#D94111` 텍스트 + `#FF5A26/30` 링.
4. **Card**: `#FFFFFF` 배경, `rounded-[22px]`, 소프트 섀도우, 상단 여백과 시선 흐름(뱃지 → 제목 → 핵심 메타 1줄 → 액션)을 일관되게 유지.

---

## 6. Motion & Micro-interactions (`60fps.design` / `transitions.dev`)

- **버튼 탭 피드백**: `transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), background-color 150ms ease` + `active:scale-[0.97]`
- **카드 호버**: `transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease`
- **불필요한 무한 부유 애니메이션(`animate-bounce`, `gentle-float`) 사용 금지** — 인터랙션에만 절제된 모션 적용.
