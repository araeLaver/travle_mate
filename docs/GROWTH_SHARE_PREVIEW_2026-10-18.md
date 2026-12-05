# 동행 모집 공유·검색 경로 개선

## 바꾼 동작
- 공유 URL `/groups/{id}`은 브라우저에는 SPA 앱을 반환하고, KakaoTalk/Facebook/Twitter/Discord/Slack/WhatsApp 등 메신저·검색 봇에는 해당 모집글의 제목, 설명, 대표 이미지를 포함한 서버 HTML을 반환한다.
- 서버 HTML 출력 전 모집 제목/설명을 HTML escape하고, 공개 읽기 전용 상세 데이터만 사용한다. 60초 캐시와 `Vary: User-Agent`를 설정한다.
- 클라이언트 상세 화면도 검색/공유용 title, description, canonical 및 Open Graph/Twitter 메타를 모집글에 맞춰 갱신한다.
- 그룹 목록의 canonical을 실제 운영 도메인 `doorimate.co.kr`으로 수정했다. 홈 메타 설명을 실제 모집글/참여 동작에 맞추고 사이트맵에는 공개 사업문의 페이지를 포함하며 인증 화면을 제외했다.

## 배포 및 확인
- API 배포: `06bfa184-c15b-4095-8a09-742fdd65655a` (Healthy/active)
- 웹 배포: `dpl_5wvxePYCcWZp52uaN4KLc21K5G2M` (Ready), `https://doorimate.co.kr`
- Facebookexternalhit과 KakaoTalk-Scrap으로 실제 모집글 `/groups/5` 요청: 각각 HTTP 200, 게시글별 OG title/description 확인.
- 같은 경로를 일반 Mozilla 브라우저 UA로 요청: SPA HTML HTTP 200.
- 운영 `sitemap.xml`: HTTP 200, 사업 문의 페이지 포함.
- 백엔드 `TravelGroupControllerTest`: 4 통과, 오류 0. 웹 `Groups`와 `GroupDetail`: 12 통과. TypeScript 검사 통과.
- 증거 HTML/XML/응답 요약은 `docs/evidence/growth-share-preview-2026-10-18/`에 보존.

공유 미리보기가 실제 외부 게시나 신규 가입, 동행 성사, 검색엔진 색인 증가, 매출을 증명하지는 않는다. Search Console/GA4의 실유입·전환 데이터와 외부 게시물 성과를 따로 관찰해야 한다.
