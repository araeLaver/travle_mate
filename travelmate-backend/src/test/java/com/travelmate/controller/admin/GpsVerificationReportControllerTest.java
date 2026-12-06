package com.travelmate.controller.admin;

import com.travelmate.entity.nft.GpsVerificationLog;
import com.travelmate.repository.nft.GpsVerificationLogRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("GpsVerificationReportController 테스트")
class GpsVerificationReportControllerTest {

    @Mock
    private GpsVerificationLogRepository logRepository;

    @InjectMocks
    private GpsVerificationReportController controller;

    @Test
    @DisplayName("전체 GPS 검증 시도·정상·차단 건수와 차단율을 집계한다")
    void aggregatesOverallFraudPreventionMetrics() {
        when(logRepository.countByValidTrue()).thenReturn(95L);
        when(logRepository.countByValidFalse()).thenReturn(5L);
        when(logRepository.findTop20ByValidFalseOrderByCreatedAtDesc()).thenReturn(List.of(
                GpsVerificationLog.builder()
                        .id(1L)
                        .userId(42L)
                        .locationId(6L)
                        .rarity("LEGENDARY")
                        .valid(false)
                        .riskScore(100)
                        .riskThreshold(40)
                        .isMockLocation(true)
                        .riskDetails("Mock Location 감지;")
                        .failureReason("위치 위조가 감지되었습니다")
                        .createdAt(LocalDateTime.now())
                        .build()
        ));

        ResponseEntity<GpsVerificationReportController.FraudReportResponse> response = controller.getReport(null);

        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().totalAttempts()).isEqualTo(100L);
        assertThat(response.getBody().verifiedCount()).isEqualTo(95L);
        assertThat(response.getBody().blockedCount()).isEqualTo(5L);
        assertThat(response.getBody().blockRatePercent()).isEqualTo(5.0);
        assertThat(response.getBody().recentBlocked()).hasSize(1);
    }
}
