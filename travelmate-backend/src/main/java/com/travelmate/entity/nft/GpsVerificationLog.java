package com.travelmate.entity.nft;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * GPS 위치 진위 판정 감사 로그 엔티티.
 * 특허 계측(검출률·오탐률) 및 지자체 스탬프 투어 부정인증 차단 리포트의 근거 데이터로 활용된다.
 */
@Entity
@Table(name = "gps_verification_logs")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GpsVerificationLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "location_id")
    private Long locationId;

    @Column(name = "rarity", length = 20)
    private String rarity;

    @Column(name = "valid", nullable = false)
    private Boolean valid;

    @Column(name = "risk_score", nullable = false)
    private Integer riskScore;

    @Column(name = "risk_threshold", nullable = false)
    private Integer riskThreshold;

    @Column(name = "distance_meters")
    private Double distanceMeters;

    @Column(name = "user_latitude")
    private Double userLatitude;

    @Column(name = "user_longitude")
    private Double userLongitude;

    @Column(name = "target_latitude")
    private Double targetLatitude;

    @Column(name = "target_longitude")
    private Double targetLongitude;

    @Column(name = "gps_accuracy")
    private Float gpsAccuracy;

    @Column(name = "is_mock_location")
    private Boolean isMockLocation;

    @Column(name = "speed_mps")
    private Double speedMps;

    @Column(name = "altitude")
    private Double altitude;

    @Column(name = "provider", length = 40)
    private String provider;

    @Column(name = "device_id", length = 120)
    private String deviceId;

    @Column(name = "risk_details", columnDefinition = "TEXT")
    private String riskDetails;

    @Column(name = "failure_reason", length = 300)
    private String failureReason;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
