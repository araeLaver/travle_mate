package com.travelmate.service;

import com.travelmate.config.CacheConfig;
import com.travelmate.dto.UserDto;
import com.travelmate.entity.User;
import com.travelmate.exception.UserException;
import com.travelmate.repository.UserRepository;
import com.travelmate.security.AuthenticatedUserId;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.Caching;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import com.travelmate.entity.UserReview;
import com.travelmate.entity.BetaInvite;
import com.travelmate.entity.Report;
import com.travelmate.repository.UserReviewRepository;
import com.travelmate.repository.UserTrustScoreRepository;
import com.travelmate.entity.UserTrustScore;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.AccessDeniedException;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final UserReviewRepository userReviewRepository;
    private final EmailService emailService;
    private final ReportService reportService;
    private final BetaInviteService betaInviteService;
    private final UserTrustScoreRepository trustScoreRepository;
    private final com.travelmate.repository.nft.UserPointRepository userPointRepository;
    private final com.travelmate.repository.RefreshTokenRepository refreshTokenRepository;

    public UserDto.Response registerUser(UserDto.RegisterRequest request) {
        // 베타 모드 체크
        if (betaInviteService.isBetaEnabled()) {
            if (request.getInviteCode() == null || request.getInviteCode().isBlank()) {
                throw new UserException("베타 기간 중에는 초대 코드가 필요합니다.");
            }
            BetaInvite invite = betaInviteService.validateInviteCode(request.getInviteCode());
            if (invite == null) {
                throw new UserException("유효하지 않거나 만료된 초대 코드입니다.");
            }
        }

        if (userRepository.existsByEmail(request.getEmail())) {
            throw new UserException("이미 존재하는 이메일입니다.");
        }

        if (userRepository.existsByNickname(request.getNickname())) {
            throw new UserException("이미 존재하는 닉네임입니다.");
        }

        User user = new User();
        user.setEmail(request.getEmail());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setNickname(request.getNickname());
        user.setPhoneNumber(request.getPhoneNumber());
        user.setTravelStyle(request.getTravelStyle());
        user.setIsActive(true);
        user.setIsLocationEnabled(false);
        user.setIsMatchingEnabled(false);
        user.setPasswordChangedAt(LocalDateTime.now());
        
        User savedUser = userRepository.save(user);
        log.info("새로운 사용자 등록: {}", savedUser.getEmail());

        // 베타 초대 코드 사용 처리
        if (betaInviteService.isBetaEnabled() && request.getInviteCode() != null) {
            betaInviteService.consumeInvite(request.getInviteCode(), savedUser.getId());
        }

        // 이메일 인증 발송
        emailService.queueVerificationEmail(savedUser.getEmail(), savedUser.getFullName());

        return convertToDto(savedUser);
    }

    public boolean verifyEmail(String token) {
        String email = emailService.getEmailByToken(token);
        if (email == null) {
            return false;
        }

        boolean verified = emailService.verifyEmail(token);
        if (verified) {
            User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UserException("사용자를 찾을 수 없습니다."));
            user.setIsEmailVerified(true);
            userRepository.save(user);
            log.info("이메일 인증 완료: {}", email);
        }
        return verified;
    }

    public void requestPasswordReset(String email) {
        User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new UserException("해당 이메일로 등록된 사용자가 없습니다."));

        emailService.sendPasswordResetEmail(email);
        log.info("비밀번호 재설정 요청: {}", email);
    }

    public void resetPassword(String token, String newPassword) {
        String email = emailService.getEmailByToken(token);
        if (email == null) {
            throw new UserException("유효하지 않은 토큰입니다.");
        }

        boolean verified = emailService.verifyEmail(token);
        if (!verified) {
            throw new UserException("만료되었거나 유효하지 않은 토큰입니다.");
        }

        User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new UserException("사용자를 찾을 수 없습니다."));

        user.setPassword(passwordEncoder.encode(newPassword));
        user.setPasswordChangedAt(LocalDateTime.now());
        userRepository.save(user);
        log.info("비밀번호 재설정 완료: {}", email);
    }
    
    public UserDto.LoginResponse loginUser(UserDto.LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
            .orElseThrow(() -> new UserException("사용자를 찾을 수 없습니다."));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new UserException("비밀번호가 일치하지 않습니다.");
        }
        
        String token = jwtService.generateToken(user.getId(), user.getEmail());
        
        UserDto.LoginResponse response = new UserDto.LoginResponse();
        response.setToken(token);
        response.setUser(convertToDto(user));
        
        log.info("사용자 로그인: {}", user.getEmail());
        return response;
    }
    
    @Transactional(readOnly = true)
    @Cacheable(value = CacheConfig.USER_PROFILES, key = "#userId")
    public UserDto.Response getUserProfile(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new UserException("사용자를 찾을 수 없습니다."));
        return convertToDto(user);
    }
    
    public void updateUserLocation(Long userId, UserDto.LocationUpdateRequest request) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new UserException("사용자를 찾을 수 없습니다."));
        
        user.setCurrentLatitude(request.getLatitude());
        user.setCurrentLongitude(request.getLongitude());
        user.setIsLocationEnabled(true);
        
        userRepository.save(user);
        log.debug("사용자 위치 업데이트: {} - ({}, {})", 
            user.getId(), request.getLatitude(), request.getLongitude());
    }
    
    @Transactional(readOnly = true)
    public List<UserDto.Response> getNearbyUsers(Double latitude, Double longitude, Double radiusKm) {
        Long currentUserId = getCurrentUserId(); // JWT에서 추출
        
        List<User> nearbyUsers = userRepository.findNearbyUsers(
            currentUserId, latitude, longitude, radiusKm);
        
        return nearbyUsers.stream()
            .map(this::convertToDto)
            .collect(Collectors.toList());
    }
    
    @Transactional(readOnly = true)
    public List<UserDto.Response> findUsersOnShake(Long userId, UserDto.ShakeRequest request) {
        // 가속도계 값으로 흔들기 강도 계산
        double shakeIntensity = Math.sqrt(
            Math.pow(request.getAccelerationX(), 2) +
            Math.pow(request.getAccelerationY(), 2) +
            Math.pow(request.getAccelerationZ(), 2)
        );
        
        // 흔들기 강도가 임계값 이상일 때만 검색
        if (shakeIntensity < 15.0) {
            return List.of();
        }
        
        // 흔들기 강도에 따라 검색 반경 조정 (1km ~ 5km)
        double searchRadius = Math.min(5.0, Math.max(1.0, shakeIntensity / 10));
        
        List<User> users = userRepository.findUsersForShake(
            request.getLatitude(), request.getLongitude(), searchRadius);
        
        log.info("폰 흔들기로 {} 반경 {}km 내 {}명의 사용자 발견", 
            userId, searchRadius, users.size());
        
        return users.stream()
            .limit(10) // 최대 10명까지만 반환
            .map(this::convertToDto)
            .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public boolean existsByEmail(String email) {
        return userRepository.existsByEmail(email);
    }

    @Transactional(readOnly = true)
    public User findByEmail(String email) {
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new UserException("사용자를 찾을 수 없습니다."));
    }

    @Transactional(readOnly = true)
    public boolean existsByNickname(String nickname) {
        return userRepository.existsByNickname(nickname);
    }

    private UserDto.Response convertToDto(User user) {
        var trustScore = trustScoreRepository.findByUserId(user.getId());
        return UserDto.Response.builder()
            .id(user.getId())
            .email(user.getEmail())
            .nickname(user.getNickname())
            .fullName(user.getFullName())
            .age(user.getAge())
            .gender(user.getGender())
            .profileImageUrl(user.getProfileImageUrl())
            .bio(user.getBio())
            .currentLatitude(user.getCurrentLatitude())
            .currentLongitude(user.getCurrentLongitude())
            .travelStyle(user.getTravelStyle())
            .interests(user.getInterests() != null ? new ArrayList<>(user.getInterests()) : null)
            .languages(user.getLanguages() != null ? new ArrayList<>(user.getLanguages()) : null)
            .rating(user.getRating())
            .reviewCount(user.getReviewCount())
            .isEmailVerified(user.getIsEmailVerified())
            .phoneVerified(user.getPhoneVerified())
            .trustBadge(trustScore.map(ts -> ts.getTrustBadge().name()).orElse(UserTrustScore.TrustBadge.NEW.name()))
            .trustScore(trustScore.map(UserTrustScore::getTotalScore).orElse(50))
            .lastActivityAt(user.getLastActivityAt())
            .createdAt(user.getCreatedAt())
            .isMatchingEnabled(Boolean.TRUE.equals(user.getIsMatchingEnabled()))
            .totalNftsCollected(user.getTotalNftsCollected() != null ? user.getTotalNftsCollected() : 0)
            .totalPoints(userPointRepository.findByUserId(user.getId())
                .map(com.travelmate.entity.nft.UserPoint::getTotalPoints)
                .orElse(0L))
            .build();
    }

    private String getTrustBadgeForUser(Long userId) {
        return trustScoreRepository.findByUserId(userId)
                .map(ts -> ts.getTrustBadge().name())
                .orElse(UserTrustScore.TrustBadge.NEW.name());
    }

    private Integer getTrustScoreForUser(Long userId) {
        return trustScoreRepository.findByUserId(userId)
                .map(UserTrustScore::getTotalScore)
                .orElse(50);
    }

    private Long getCurrentUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getName() != null) {
            try {
                return AuthenticatedUserId.parse(authentication);
            } catch (AccessDeniedException e) {
                log.warn("Invalid user ID format: {}", authentication.getName());
            }
        }
        return null;
    }
    
    @Caching(evict = {
        @CacheEvict(value = CacheConfig.USER_PROFILES, key = "#userId"),
        @CacheEvict(value = CacheConfig.USERS, key = "#userId"),
        // 매칭 참여 여부나 프로필(여행 스타일·나이 등)이 바뀌면 후보군과 점수가 달라진다.
        // 추천은 @Cacheable이라 비우지 않으면 매칭을 껐는데도 캐시된 추천이 계속 나간다.
        @CacheEvict(value = "matchRecommendations", allEntries = true)
    })
    public UserDto.Response updateUserProfile(Long userId, UserDto.UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new UserException("사용자를 찾을 수 없습니다."));
        
        if (request.getNickname() != null && !request.getNickname().equals(user.getNickname())) {
            if (userRepository.existsByNickname(request.getNickname())) {
                throw new UserException("이미 존재하는 닉네임입니다.");
            }
            user.setNickname(request.getNickname());
        }

        if (request.getFullName() != null) {
            user.setFullName(request.getFullName());
        }

        if (request.getAge() != null) {
            user.setAge(request.getAge());
        }

        if (request.getGender() != null) {
            user.setGender(request.getGender());
        }
        
        if (request.getBio() != null) {
            user.setBio(request.getBio());
        }
        
        if (request.getProfileImageUrl() != null) {
            user.setProfileImageUrl(request.getProfileImageUrl());
        }
        
        if (request.getPhoneNumber() != null) {
            user.setPhoneNumber(request.getPhoneNumber());
        }
        
        if (request.getTravelStyle() != null) {
            user.setTravelStyle(request.getTravelStyle());
        }

        if (request.getIsMatchingEnabled() != null) {
            user.setIsMatchingEnabled(request.getIsMatchingEnabled());
        }

        if (request.getInterests() != null) {
            user.setInterests(new ArrayList<>(request.getInterests()));
        }

        if (request.getLanguages() != null) {
            user.setLanguages(new ArrayList<>(request.getLanguages()));
        }
        
        User savedUser = userRepository.save(user);
        log.info("사용자 프로필 업데이트: {}", userId);
        
        return convertToDto(savedUser);
    }
    
    public void updateFcmToken(Long userId, String fcmToken) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new UserException("사용자를 찾을 수 없습니다."));
        
        user.setFcmToken(fcmToken);
        userRepository.save(user);
        log.info("FCM 토큰 업데이트: User {}", userId);
    }
    
    /**
     * 계정 삭제 요청을 처리한다.
     *
     * 행(row) 자체는 남긴다. 그룹 멤버십·채팅 메시지·리뷰가 user_id를 외래키로 잡고 있어
     * 하드 삭제하면 다른 사용자의 여행 기록까지 깨지기 때문이다. 대신 그 행에서 개인을
     * 식별할 수 있는 값을 전부 지운다. Play의 계정 삭제 정책이 요구하는 것은 개인정보의
     * 실제 제거이지 행의 물리적 삭제가 아니다.
     *
     * unique 제약이 걸린 email/nickname은 null로 둘 수 없으므로 식별 불가능한
     * 플레이스홀더로 치환한다. 비밀번호는 복구 불가능한 난수로 덮어 재로그인을 막고,
     * 발급된 리프레시 토큰은 전부 폐기해 기존 세션을 즉시 끊는다.
     */
    @Transactional
    public void deleteUser(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new UserException("사용자를 찾을 수 없습니다."));

        String tombstone = "deleted-" + userId;

        user.setEmail(tombstone + "@deleted.doorimate.local");
        user.setNickname("탈퇴한 사용자 " + userId);
        user.setPassword(passwordEncoder.encode(UUID.randomUUID().toString()));
        user.setFullName(null);
        user.setAge(null);
        user.setGender(null);
        user.setProfileImageUrl(null);
        user.setBio(null);
        user.setTravelStyle(null);
        user.setInterests(new ArrayList<>());
        user.setLanguages(new ArrayList<>());
        user.setCurrentLatitude(null);
        user.setCurrentLongitude(null);
        user.setPhoneNumber(null);
        user.setPhoneVerified(false);
        user.setFcmToken(null);
        user.setProviderId(null);
        user.setIsLocationEnabled(false);
        user.setIsMatchingEnabled(false);
        user.setIsEmailVerified(false);
        user.setIsActive(false);
        user.setDeletionRequestedAt(LocalDateTime.now());

        userRepository.save(user);
        refreshTokenRepository.revokeAllByUser(user);

        log.info("사용자 계정 삭제 처리 완료: {}", userId);
    }
    
    public UserDto.ReportResponse reportUser(Long reporterId, UserDto.ReportRequest request) {
        Report.ReportType reportType;
        try {
            reportType = Report.ReportType.valueOf(request.getReportType().toUpperCase());
        } catch (IllegalArgumentException e) {
            reportType = Report.ReportType.OTHER;
        }

        Report report = reportService.createReport(
            reporterId,
            request.getReportedUserId(),
            reportType,
            request.getReason(),
            request.getDescription()
        );

        return UserDto.ReportResponse.builder()
            .id(report.getId())
            .reporterId(reporterId)
            .reportedUserId(request.getReportedUserId())
            .reportType(report.getReportType().name())
            .reason(report.getReason())
            .status(report.getStatus().name())
            .createdAt(report.getCreatedAt())
            .build();
    }
    
    @Transactional(readOnly = true)
    public List<UserDto.ReviewResponse> getUserReviews(Long userId) {
        // N+1 방지: reviewer를 함께 로드
        List<UserReview> reviews = userReviewRepository.findByRevieweeIdWithReviewer(userId);

        return reviews.stream()
            .map(this::convertToReviewDto)
            .collect(Collectors.toList());
    }
    
    public UserDto.ReviewResponse writeReview(Long reviewerId, UserDto.WriteReviewRequest request) {
        User reviewer = userRepository.findById(reviewerId)
            .orElseThrow(() -> new UserException("리뷰어를 찾을 수 없습니다."));

        User reviewed = userRepository.findById(request.getReviewedUserId())
            .orElseThrow(() -> new UserException("리뷰 대상자를 찾을 수 없습니다."));
        
        // 중복 리뷰 체크
        if (userReviewRepository.existsByReviewerIdAndRevieweeId(reviewerId, request.getReviewedUserId())) {
            throw new UserException("이미 해당 사용자에 대한 리뷰를 작성했습니다.");
        }
        
        UserReview review = new UserReview();
        review.setReviewer(reviewer);
        review.setReviewee(reviewed);
        review.setRating(request.getRating());
        review.setComment(request.getComment());
        
        UserReview savedReview = userReviewRepository.save(review);
        log.info("사용자 리뷰 작성: {} -> {} (평점: {})", reviewerId, request.getReviewedUserId(), request.getRating());
        
        return convertToReviewDto(savedReview);
    }
    
    private UserDto.ReviewResponse convertToReviewDto(UserReview review) {
        UserDto.ReviewResponse dto = new UserDto.ReviewResponse();
        dto.setId(review.getId());
        dto.setReviewerId(review.getReviewer().getId());
        dto.setReviewerNickname(review.getReviewer().getNickname());
        dto.setReviewerProfileImageUrl(review.getReviewer().getProfileImageUrl());
        dto.setRating(review.getRating());
        dto.setComment(review.getComment());
        dto.setCreatedAt(review.getCreatedAt());
        return dto;
    }
}
