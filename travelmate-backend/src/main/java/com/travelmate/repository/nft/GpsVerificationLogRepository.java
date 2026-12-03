package com.travelmate.repository.nft;

import com.travelmate.entity.nft.GpsVerificationLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GpsVerificationLogRepository extends JpaRepository<GpsVerificationLog, Long> {
    List<GpsVerificationLog> findTop50ByUserIdOrderByCreatedAtDesc(Long userId);
    long countByLocationIdAndValidTrue(Long locationId);
    long countByLocationIdAndValidFalse(Long locationId);
}
