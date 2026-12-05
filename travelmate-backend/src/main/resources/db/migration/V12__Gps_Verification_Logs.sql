-- V12: GPS 위치 진위 판정 감사 로그 테이블 (특허 계측 및 지자체 부정인증 차단 리포트용)
CREATE TABLE IF NOT EXISTS gps_verification_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    location_id BIGINT,
    rarity VARCHAR(20),
    valid BOOLEAN NOT NULL,
    risk_score INTEGER NOT NULL,
    risk_threshold INTEGER NOT NULL,
    distance_meters DOUBLE PRECISION,
    user_latitude DOUBLE PRECISION,
    user_longitude DOUBLE PRECISION,
    target_latitude DOUBLE PRECISION,
    target_longitude DOUBLE PRECISION,
    gps_accuracy REAL,
    is_mock_location BOOLEAN,
    speed_mps DOUBLE PRECISION,
    altitude DOUBLE PRECISION,
    provider VARCHAR(40),
    device_id VARCHAR(120),
    risk_details TEXT,
    failure_reason VARCHAR(300),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_gps_verif_logs_user_created ON gps_verification_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gps_verif_logs_location_valid ON gps_verification_logs(location_id, valid);
CREATE INDEX IF NOT EXISTS idx_gps_verif_logs_created ON gps_verification_logs(created_at DESC);
