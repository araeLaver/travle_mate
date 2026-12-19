# 응답 지연을 줄이기 위한 운영 서버 전환안 — 미적용

현재 무료 인스턴스: Frankfurt, 0.1 vCPU/512MB, 유휴 1시간 후 자동 수면. PostgreSQL은 Singapore.

제안: Singapore `eco-small` 0.5 vCPU/1GB, 1개 상시 가동. Koyeb 공식 문서의 인스턴스 비용 표는 월 약 US$5.36를 표시한다. DB·트래픽·세금 등의 별도 비용은 이 금액에 포함되지 않는다. 실제 사용량 청구이므로 고정 견적은 아니다.

목적: CPU 여유를 늘리고 앱과 DB의 지역 간 통신을 줄인다. 응답 시간 개선은 전환 후 동일 QA 가입/로그인 반복 측정으로 판정한다.

사용자 비용 승인 전에는 실행하지 않는다. 기존 서비스의 이미지, 포트, 도메인, CORS, 비밀 참조, DB 환경변수는 유지한다. 지역 이동으로 프로세스와 로컬 Redis는 새로 시작한다.

승인 후 적용 예정 명령:
```sh
koyeb service update fryndo/api --skip-build --instance-type eco-small --regions '!fra' --regions sin --min-scale 1 --max-scale 1 --deep-sleep-delay 0
```

배포 준비/헬스는 상태 표시와 별개로 실제 가입 → 로그인 → 프로필 저장 → 매칭 → 그룹 → 채팅을 재검증한다. 1시간 유휴 이후에도 인증 완료를 확인한다.

되돌림 계획: 기존 `fra/free` 구성으로 복귀(기존 기능/수면 제약도 다시 발생). 지역/인스턴스 변경과 과금 중단을 Koyeb API에서 재확인한다.

공식 사양/비용: https://www.koyeb.com/docs/reference/instances
수면 제약: https://www.koyeb.com/docs/run-and-scale/scale-to-zero
