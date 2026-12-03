package com.travelmate.service.nft;

import com.travelmate.entity.nft.GpsVerificationLog;
import com.travelmate.entity.nft.Rarity;
import com.travelmate.repository.nft.GpsVerificationLogRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;

/**
 * GPS 위조 방지를 위한 다층 위치 진위 판정 서비스.
 *
 * 특허 실시예 핵심 구성:
 * 1) 모의 위치·정확도 누락(null) 무검사 통과 차단
 * 2) 보상 가치(희귀도) 연동 동적 위험 점수 임계값 및 요구 정확도 차등 적용
 * 3) 분산 위치 이력 기반 순간이동·비정상 속도·기기 전환·연속 수집 패턴 탐지
 * 4) 판정 결과 및 단말 원본 신호의 영구 감사 로그 기록
 */
@Service
@Slf4j
public class GpsVerificationService {

    private static final double EARTH_RADIUS_METERS = 6371000;
    private static final float MAX_GPS_ACCURACY = 100.0f; // 기본 100m 이상이면 불안정
    private static final double MAX_HUMAN_SPEED_MPS = 50.0; // 180km/h (고속철도 수준)
    private static final double TELEPORT_THRESHOLD_METERS = 10000; // 10km 이상 순간이동 의심
    private static final int RISK_SCORE_THRESHOLD = 70; // 기본 70점 이상이면 거부
    private static final int MISSING_MOCK_SIGNAL_PENALTY = 15;
    private static final int MISSING_ACCURACY_SIGNAL_PENALTY = 15;

    // 위치 이력 저장소 (운영: Redis 분산 캐시 / 폴백: 인메모리) — 다중 인스턴스 우회 방지
    private final LocationHistoryStore historyStore;
    private final GpsVerificationLogRepository verificationLogRepository;

    public GpsVerificationService(LocationHistoryStore historyStore) {
        this(historyStore, null);
    }

    @Autowired
    public GpsVerificationService(
            LocationHistoryStore historyStore,
            @Autowired(required = false) GpsVerificationLogRepository verificationLogRepository) {
        this.historyStore = historyStore;
        this.verificationLogRepository = verificationLogRepository;
    }

    /**
     * 보상 가치(희귀도)에 따른 동적 위험 점수 임계값 반환.
     * 보상 가치가 높을수록 엄격한 판정 기준을 적용한다.
     */
    public int resolveRiskThreshold(Rarity rarity) {
        if (rarity == null) {
            return RISK_SCORE_THRESHOLD;
        }
        return switch (rarity) {
            case COMMON -> 70;
            case RARE -> 60;
            case EPIC -> 50;
            case LEGENDARY -> 40;
        };
    }

    /**
     * 보상 가치(희귀도)에 따른 최대 허용 GPS 정확도(미터) 반환.
     */
    public float resolveMaxAccuracy(Rarity rarity) {
        if (rarity == null) {
            return MAX_GPS_ACCURACY;
        }
        return switch (rarity) {
            case COMMON -> 100.0f;
            case RARE -> 80.0f;
            case EPIC -> 60.0f;
            case LEGENDARY -> 40.0f;
        };
    }

    /**
     * GPS 검증 수행
     */
    public GpsVerificationResult verify(GpsVerificationRequest request) {
        int riskScore = 0;
        StringBuilder riskDetails = new StringBuilder();
        int riskThreshold = resolveRiskThreshold(request.rarity());
        float maxAllowedAccuracy = resolveMaxAccuracy(request.rarity());

        // 1. Mock Location 감지 및 누락 신호(null) 페널티
        if (Boolean.TRUE.equals(request.isMockLocation())) {
            log.warn("Mock location detected: userId={}", request.getUserId());
            riskDetails.append("Mock Location 감지; ");
            GpsVerificationResult result = GpsVerificationResult.failed("위치 위조가 감지되었습니다", 100);
            persistLog(request, result, riskThreshold, 0.0, riskDetails.toString());
            return result;
        }
        if (request.isMockLocation() == null) {
            riskScore += MISSING_MOCK_SIGNAL_PENALTY;
            riskDetails.append("모의 위치 신호 누락(+").append(MISSING_MOCK_SIGNAL_PENALTY).append("); ");
        }

        // 2. GPS 정확도 검사 (null 누락 신호도 감점)
        if (request.getGpsAccuracy() == null) {
            riskScore += MISSING_ACCURACY_SIGNAL_PENALTY;
            riskDetails.append("GPS 정확도 신호 누락(+").append(MISSING_ACCURACY_SIGNAL_PENALTY).append("); ");
        } else if (request.getGpsAccuracy() > maxAllowedAccuracy) {
            riskScore += 30;
            riskDetails.append("GPS 정확도 불량(").append(request.getGpsAccuracy())
                    .append("m > ").append(maxAllowedAccuracy).append("m); ");
        }

        // 3. 거리 검증
        double distance = calculateDistance(
                request.getUserLatitude(), request.getUserLongitude(),
                request.getTargetLatitude(), request.getTargetLongitude()
        );

        if (distance > request.getCollectRadius()) {
            GpsVerificationResult result = GpsVerificationResult.failed(
                    String.format("목표 지점까지 %.0fm 남았습니다. %dm 이내로 접근해주세요",
                            distance, request.getCollectRadius()),
                    riskScore
            );
            persistLog(request, result, riskThreshold, distance, riskDetails.toString());
            return result;
        }

        // 4. 이동 속도 검사 (순간이동 방지)
        LocationHistoryStore.LocationRecord lastLocation = historyStore.get(request.getUserId()).orElse(null);
        if (lastLocation != null) {
            double distanceFromLast = calculateDistance(
                    lastLocation.latitude(), lastLocation.longitude(),
                    request.getUserLatitude(), request.getUserLongitude()
            );

            Duration timeDiff = Duration.between(lastLocation.timestamp(), LocalDateTime.now());
            double timeSec = timeDiff.toMillis() / 1000.0;

            if (timeSec > 0) {
                double speedMps = distanceFromLast / timeSec;

                // 순간이동 감지 (10km 이상을 1분 내에)
                if (distanceFromLast > TELEPORT_THRESHOLD_METERS && timeSec < 60) {
                    riskScore += 50;
                    riskDetails.append("순간이동 의심(").append(String.format("%.0fm", distanceFromLast))
                            .append(" in ").append(String.format("%.0fs", timeSec)).append("); ");
                    log.warn("Teleportation suspected: userId={}, distance={}m, time={}s",
                            request.getUserId(), distanceFromLast, timeSec);
                }
                // 비정상 속도 감지
                else if (speedMps > MAX_HUMAN_SPEED_MPS) {
                    riskScore += 25;
                    riskDetails.append("비정상 속도(").append(String.format("%.0f", speedMps * 3.6)).append("km/h); ");
                    log.warn("Abnormal speed detected: userId={}, speed={}km/h",
                            request.getUserId(), speedMps * 3.6);
                }
            }
        }

        // 4-1. 단말 보고 속도 이상 검사
        if (request.speedMps() != null && request.speedMps() > MAX_HUMAN_SPEED_MPS) {
            riskScore += 20;
            riskDetails.append("단말 보고 비정상 속도(").append(String.format("%.0f", request.speedMps() * 3.6)).append("km/h); ");
        }

        // 5. 디바이스 ID 검사 (동일 사용자 다른 디바이스 전환)
        if (lastLocation != null && request.getDeviceId() != null &&
                !request.getDeviceId().equals(lastLocation.deviceId())) {
            riskScore += 15;
            riskDetails.append("디바이스 변경; ");
        }

        // 6. 연속 수집 패턴 검사 (너무 빠른 수집)
        if (lastLocation != null) {
            Duration timeSinceLastCollect = Duration.between(lastLocation.timestamp(), LocalDateTime.now());
            if (timeSinceLastCollect.toSeconds() < 30) {
                riskScore += 20;
                riskDetails.append("연속 수집 시도(").append(timeSinceLastCollect.toSeconds()).append("초); ");
            }
        }

        // 위치 히스토리 업데이트 (분산 저장소)
        historyStore.put(request.getUserId(), new LocationHistoryStore.LocationRecord(
                request.getUserLatitude(),
                request.getUserLongitude(),
                LocalDateTime.now(),
                request.getDeviceId()
        ));

        // 7. 보상 가치 연동 동적 위험도 점수 평가
        if (riskScore >= riskThreshold) {
            log.warn("High risk GPS verification: userId={}, rarity={}, score={}/{}, details={}",
                    request.getUserId(), request.rarity(), riskScore, riskThreshold, riskDetails);
            GpsVerificationResult result = GpsVerificationResult.failed(
                    "위치 검증에 실패했습니다. 잠시 후 다시 시도해주세요",
                    riskScore
            );
            persistLog(request, result, riskThreshold, distance, riskDetails.toString());
            return result;
        }

        log.info("GPS verification passed: userId={}, distance={}m, riskScore={}/{}",
                request.getUserId(), distance, riskScore, riskThreshold);

        GpsVerificationResult result = GpsVerificationResult.success(distance, riskScore);
        persistLog(request, result, riskThreshold, distance, riskDetails.toString());
        return result;
    }

    private void persistLog(
            GpsVerificationRequest request,
            GpsVerificationResult result,
            int riskThreshold,
            double distanceMeters,
            String riskDetails) {
        if (verificationLogRepository == null || request.getUserId() == null) {
            return;
        }
        try {
            GpsVerificationLog entry = GpsVerificationLog.builder()
                    .userId(request.getUserId())
                    .locationId(request.locationId())
                    .rarity(request.rarity() != null ? request.rarity().name() : null)
                    .valid(result.isValid())
                    .riskScore(result.getRiskScore())
                    .riskThreshold(riskThreshold)
                    .distanceMeters(distanceMeters)
                    .userLatitude(request.getUserLatitude())
                    .userLongitude(request.getUserLongitude())
                    .targetLatitude(request.getTargetLatitude())
                    .targetLongitude(request.getTargetLongitude())
                    .gpsAccuracy(request.getGpsAccuracy())
                    .isMockLocation(request.isMockLocation())
                    .speedMps(request.speedMps())
                    .altitude(request.altitude())
                    .provider(request.provider())
                    .deviceId(request.getDeviceId())
                    .riskDetails(riskDetails == null || riskDetails.isBlank() ? null : riskDetails.trim())
                    .failureReason(result.isValid() ? null : result.getMessage())
                    .build();
            verificationLogRepository.save(entry);
        } catch (Exception e) {
            log.warn("Failed to persist GPS verification audit log: {}", e.getMessage());
        }
    }

    /**
     * 두 지점 간 거리 계산 (Haversine formula)
     */
    public double calculateDistance(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);

        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) *
                        Math.sin(dLng / 2) * Math.sin(dLng / 2);

        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return EARTH_RADIUS_METERS * c;
    }

    /**
     * 사용자 위치 히스토리 초기화 (테스트용)
     */
    public void clearUserHistory(Long userId) {
        historyStore.remove(userId);
    }

    // ===== Inner Classes =====

    public record GpsVerificationRequest(
            Long userId,
            Double userLatitude,
            Double userLongitude,
            Double targetLatitude,
            Double targetLongitude,
            Integer collectRadius,
            Float gpsAccuracy,
            Boolean isMockLocation,
            String deviceId,
            Long locationId,
            Rarity rarity,
            Double speedMps,
            Double altitude,
            String provider
    ) {
        /** 기존 9인자 생성자 호환 유지 */
        public GpsVerificationRequest(
                Long userId,
                Double userLatitude,
                Double userLongitude,
                Double targetLatitude,
                Double targetLongitude,
                Integer collectRadius,
                Float gpsAccuracy,
                Boolean isMockLocation,
                String deviceId
        ) {
            this(userId, userLatitude, userLongitude, targetLatitude, targetLongitude,
                    collectRadius, gpsAccuracy, isMockLocation, deviceId,
                    null, null, null, null, null);
        }

        public Long getUserId() { return userId; }
        public Double getUserLatitude() { return userLatitude; }
        public Double getUserLongitude() { return userLongitude; }
        public Double getTargetLatitude() { return targetLatitude; }
        public Double getTargetLongitude() { return targetLongitude; }
        public Integer getCollectRadius() { return collectRadius; }
        public Float getGpsAccuracy() { return gpsAccuracy; }
        public Boolean isMockLocation() { return isMockLocation; }
        public String getDeviceId() { return deviceId; }
    }

    public record GpsVerificationResult(
            boolean valid,
            String message,
            double distance,
            int riskScore
    ) {
        public static GpsVerificationResult success(double distance, int riskScore) {
            return new GpsVerificationResult(true, "위치 검증 성공", distance, riskScore);
        }

        public static GpsVerificationResult failed(String message, int riskScore) {
            return new GpsVerificationResult(false, message, 0, riskScore);
        }

        public boolean isValid() { return valid; }
        public String getMessage() { return message; }
        public double getDistance() { return distance; }
        public int getRiskScore() { return riskScore; }
    }
}
