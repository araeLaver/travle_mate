package com.travelmate.controller.admin;

import com.travelmate.entity.nft.GpsVerificationLog;
import com.travelmate.repository.nft.GpsVerificationLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 지자체 PoC 및 특허 계측용 GPS 위치 진위 판정 감사 리포트 API.
 */
@RestController
@RequestMapping("/admin/gps-verification")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class GpsVerificationReportController {

    private final GpsVerificationLogRepository logRepository;

    @GetMapping("/report")
    public ResponseEntity<FraudReportResponse> getReport(
            @RequestParam(required = false) Long locationId) {

        long verifiedCount = locationId != null
                ? logRepository.countByLocationIdAndValidTrue(locationId)
                : logRepository.countByValidTrue();
        long blockedCount = locationId != null
                ? logRepository.countByLocationIdAndValidFalse(locationId)
                : logRepository.countByValidFalse();
        long totalAttempts = verifiedCount + blockedCount;
        double blockRatePercent = totalAttempts == 0
                ? 0.0
                : Math.round((blockedCount * 10000.0) / totalAttempts) / 100.0;

        List<GpsVerificationLog> recentBlockedEntities = locationId != null
                ? logRepository.findTop20ByLocationIdAndValidFalseOrderByCreatedAtDesc(locationId)
                : logRepository.findTop20ByValidFalseOrderByCreatedAtDesc();

        List<BlockedAttemptSummary> recentBlocked = recentBlockedEntities.stream()
                .map(log -> new BlockedAttemptSummary(
                        log.getId(),
                        log.getUserId(),
                        log.getLocationId(),
                        log.getRarity(),
                        log.getRiskScore(),
                        log.getRiskThreshold(),
                        log.getIsMockLocation(),
                        log.getGpsAccuracy(),
                        log.getRiskDetails(),
                        log.getFailureReason(),
                        log.getCreatedAt()
                ))
                .toList();

        return ResponseEntity.ok(new FraudReportResponse(
                locationId,
                totalAttempts,
                verifiedCount,
                blockedCount,
                blockRatePercent,
                recentBlocked
        ));
    }

    public record BlockedAttemptSummary(
            Long id,
            Long userId,
            Long locationId,
            String rarity,
            Integer riskScore,
            Integer riskThreshold,
            Boolean isMockLocation,
            Float gpsAccuracy,
            String riskDetails,
            String failureReason,
            LocalDateTime createdAt
    ) {}

    public record FraudReportResponse(
            Long locationId,
            long totalAttempts,
            long verifiedCount,
            long blockedCount,
            double blockRatePercent,
            List<BlockedAttemptSummary> recentBlocked
    ) {}
}
