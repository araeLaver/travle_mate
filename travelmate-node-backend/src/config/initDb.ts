/**
 * Idempotent PostgreSQL schema initializer for TravelMate Node.js Backend.
 * Ensures all core tables exist on fresh deployments (e.g. Fly.io) without breaking existing tables.
 */

import { query, isDatabaseConfigured } from './db';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255),
  nickname VARCHAR(100) UNIQUE NOT NULL,
  full_name VARCHAR(100),
  profile_image_url TEXT,
  bio TEXT,
  travel_style VARCHAR(50),
  languages JSONB DEFAULT '["한국어"]'::jsonb,
  provider VARCHAR(30),
  provider_id VARCHAR(255),
  role VARCHAR(30) NOT NULL DEFAULT 'USER',
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_email_verified BOOLEAN NOT NULL DEFAULT false,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  rating DOUBLE PRECISION DEFAULT 4.8,
  review_count INTEGER DEFAULT 0,
  total_trips INTEGER DEFAULT 0,
  trust_score INTEGER DEFAULT 70,
  trust_level VARCHAR(20) DEFAULT 'BRONZE',
  total_points INTEGER DEFAULT 0,
  total_nfts_collected INTEGER DEFAULT 0,
  last_activity_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS posts (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'GENERAL',
  author_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  location_name VARCHAR(255),
  location_latitude DOUBLE PRECISION,
  location_longitude DOUBLE PRECISION,
  view_count INTEGER NOT NULL DEFAULT 0,
  like_count INTEGER NOT NULL DEFAULT 0,
  comment_count INTEGER NOT NULL DEFAULT 0,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS post_likes (
  id BIGSERIAL PRIMARY KEY,
  post_id BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(post_id, user_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id BIGSERIAL PRIMARY KEY,
  post_id BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id BIGINT REFERENCES comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_follows (
  id BIGSERIAL PRIMARY KEY,
  follower_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(follower_id, following_id)
);

CREATE TABLE IF NOT EXISTS travel_itineraries (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  start_date DATE,
  end_date DATE,
  visibility VARCHAR(20) NOT NULL DEFAULT 'PUBLIC',
  share_code VARCHAR(64) UNIQUE,
  cover_image TEXT,
  view_count INTEGER NOT NULL DEFAULT 0,
  like_count INTEGER NOT NULL DEFAULT 0,
  copy_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS itinerary_items (
  id BIGSERIAL PRIMARY KEY,
  itinerary_id BIGINT NOT NULL REFERENCES travel_itineraries(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL DEFAULT 1,
  order_index INTEGER NOT NULL DEFAULT 0,
  type VARCHAR(50) NOT NULL DEFAULT 'ATTRACTION',
  title VARCHAR(255) NOT NULL,
  notes TEXT,
  place_name VARCHAR(255),
  place_address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  start_time VARCHAR(20),
  end_time VARCHAR(20),
  duration_minutes INTEGER,
  estimated_cost NUMERIC(12, 2),
  currency VARCHAR(10) DEFAULT 'KRW',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS collectible_locations (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  region VARCHAR(100),
  country VARCHAR(100) DEFAULT '대한민국',
  category VARCHAR(50) DEFAULT 'LANDMARK',
  rarity VARCHAR(30) DEFAULT 'COMMON',
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  collect_radius INTEGER NOT NULL DEFAULT 150,
  image_url TEXT,
  point_reward INTEGER NOT NULL DEFAULT 50,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_nft_collections (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  location_id BIGINT NOT NULL REFERENCES collectible_locations(id) ON DELETE CASCADE,
  mint_status VARCHAR(30) NOT NULL DEFAULT 'NOT_MINTED',
  token_id VARCHAR(128),
  transaction_hash VARCHAR(128),
  collected_latitude DOUBLE PRECISION,
  collected_longitude DOUBLE PRECISION,
  collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  device_id VARCHAR(255),
  is_verified BOOLEAN NOT NULL DEFAULT true,
  earned_points INTEGER NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, location_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL DEFAULT 'SYSTEM',
  title VARCHAR(255) NOT NULL,
  message TEXT,
  data JSONB DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS travel_groups (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description TEXT DEFAULT '',
  destination VARCHAR(160) NOT NULL DEFAULT '미정',
  start_date DATE,
  end_date DATE,
  max_members INTEGER NOT NULL DEFAULT 10,
  current_members INTEGER NOT NULL DEFAULT 1,
  travel_style VARCHAR(60) DEFAULT 'CULTURE',
  status VARCHAR(30) NOT NULL DEFAULT 'RECRUITING',
  is_public BOOLEAN NOT NULL DEFAULT true,
  cover_image TEXT,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  budget_min INTEGER,
  budget_max INTEGER,
  budget_currency VARCHAR(10) DEFAULT 'KRW',
  creator_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS travel_group_members (
  id BIGSERIAL PRIMARY KEY,
  group_id BIGINT NOT NULL REFERENCES travel_groups(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'MEMBER',
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(group_id, user_id)
);

CREATE TABLE IF NOT EXISTS match_requests (
  id BIGSERIAL PRIMARY KEY,
  requester_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  message TEXT DEFAULT '',
  travel_destination VARCHAR(160),
  travel_start_date DATE,
  travel_end_date DATE,
  total_score NUMERIC(5, 2) DEFAULT 85.0,
  score_breakdown JSONB DEFAULT '{}'::jsonb,
  responded_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_rooms (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  room_type VARCHAR(30) NOT NULL DEFAULT 'DIRECT',
  group_id BIGINT UNIQUE REFERENCES travel_groups(id) ON DELETE CASCADE,
  created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_room_members (
  id BIGSERIAL PRIMARY KEY,
  room_id BIGINT NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'MEMBER',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(room_id, user_id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGSERIAL PRIMARY KEY,
  room_id BIGINT NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  group_id BIGINT REFERENCES travel_groups(id) ON DELETE CASCADE,
  sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  message_type VARCHAR(20) NOT NULL DEFAULT 'TEXT',
  image_url TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  location_name VARCHAR(255),
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_groups_status ON travel_groups(status);
CREATE INDEX IF NOT EXISTS idx_travel_group_members_user ON travel_group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_match_requests_receiver ON match_requests(receiver_id, status);
CREATE INDEX IF NOT EXISTS idx_match_requests_requester ON match_requests(requester_id, status);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON chat_messages(room_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_group ON chat_messages(group_id, created_at DESC);
`;

/**
 * Engagement schema (bookmarks, reviews, points, achievements).
 * Run separately so a failure here never blocks the core schema.
 */
const ENGAGEMENT_SCHEMA_SQL = `
-- ===== Engagement: bookmarks / reviews / points / achievements =====
CREATE TABLE IF NOT EXISTS bookmarks (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type VARCHAR(20) NOT NULL,
  target_id BIGINT NOT NULL,
  folder_name VARCHAR(50),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS location_reviews (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  location_id BIGINT NOT NULL REFERENCES collectible_locations(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  visited_season VARCHAR(10),
  photo_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  helpful_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, location_id)
);

CREATE TABLE IF NOT EXISTS location_review_helpful (
  id BIGSERIAL PRIMARY KEY,
  review_id BIGINT NOT NULL REFERENCES location_reviews(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(review_id, user_id)
);

CREATE TABLE IF NOT EXISTS travel_reviews (
  id BIGSERIAL PRIMARY KEY,
  reviewer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewee_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_request_id BIGINT NOT NULL REFERENCES match_requests(id) ON DELETE CASCADE,
  punctuality_score SMALLINT NOT NULL CHECK (punctuality_score BETWEEN 1 AND 5),
  manners_score SMALLINT NOT NULL CHECK (manners_score BETWEEN 1 AND 5),
  communication_score SMALLINT NOT NULL CHECK (communication_score BETWEEN 1 AND 5),
  would_travel_again BOOLEAN NOT NULL DEFAULT false,
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(reviewer_id, match_request_id)
);

CREATE TABLE IF NOT EXISTS point_transactions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(20) NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  balance_after INTEGER NOT NULL,
  source VARCHAR(40) NOT NULL,
  description TEXT,
  related_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  reference_key VARCHAR(120) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS achievements (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(60) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon_url TEXT,
  badge_image_url TEXT,
  type VARCHAR(20) NOT NULL,
  rarity VARCHAR(20) NOT NULL DEFAULT 'COMMON',
  point_reward INTEGER NOT NULL DEFAULT 0,
  grants_badge_nft BOOLEAN NOT NULL DEFAULT false,
  metric VARCHAR(40) NOT NULL,
  target_progress INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_achievements (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id BIGINT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  points_awarded INTEGER NOT NULL DEFAULT 0,
  UNIQUE(user_id, achievement_id)
);

INSERT INTO achievements (code, name, description, type, rarity, point_reward, grants_badge_nft, metric, target_progress, sort_order) VALUES
  ('FIRST_NFT', '첫 수집', '첫 번째 장소 NFT를 수집하세요.', 'COLLECTION', 'COMMON', 50, false, 'NFT_COUNT', 1, 10),
  ('NFT_COLLECTOR_10', '수집가', '장소 NFT 10개를 수집하세요.', 'COLLECTION', 'RARE', 200, false, 'NFT_COUNT', 10, 11),
  ('NFT_MASTER_50', '수집 마스터', '장소 NFT 50개를 수집하세요.', 'COLLECTION', 'EPIC', 1000, true, 'NFT_COUNT', 50, 12),
  ('REGION_EXPLORER_3', '지역 탐험가', '서로 다른 3개 지역에서 NFT를 수집하세요.', 'EXPLORATION', 'COMMON', 100, false, 'REGION_COUNT', 3, 20),
  ('REGION_EXPLORER_10', '전국 일주', '서로 다른 10개 지역에서 NFT를 수집하세요.', 'EXPLORATION', 'RARE', 500, true, 'REGION_COUNT', 10, 21),
  ('FIRST_FOLLOWER', '첫 팔로워', '첫 번째 팔로워를 얻으세요.', 'SOCIAL', 'COMMON', 30, false, 'FOLLOWER_COUNT', 1, 30),
  ('POPULAR_TRAVELER', '인기 여행자', '팔로워 50명을 달성하세요.', 'SOCIAL', 'EPIC', 500, true, 'FOLLOWER_COUNT', 50, 31),
  ('FIRST_GROUP', '함께 떠나요', '여행 그룹에 처음 참여하세요.', 'SOCIAL', 'COMMON', 50, false, 'GROUP_COUNT', 1, 32),
  ('FIRST_MATCH', '첫 동행', '첫 동행 매칭을 성사시키세요.', 'SOCIAL', 'COMMON', 50, false, 'MATCH_COUNT', 1, 33),
  ('FIRST_REVIEW', '첫 리뷰', '장소 또는 동행 리뷰를 처음 작성하세요.', 'SOCIAL', 'COMMON', 30, false, 'REVIEW_COUNT', 1, 34),
  ('REVIEWER_10', '리뷰어', '리뷰 10개를 작성하세요.', 'SOCIAL', 'RARE', 200, false, 'REVIEW_COUNT', 10, 35),
  ('LEGENDARY_HUNTER', '전설의 사냥꾼', '레전더리 등급 장소 NFT를 수집하세요.', 'SPECIAL', 'LEGENDARY', 1000, true, 'LEGENDARY_NFT_COUNT', 1, 40),
  ('FIRST_ITINERARY', '여행 설계자', '첫 여행 일정을 만드세요.', 'SPECIAL', 'COMMON', 30, false, 'ITINERARY_COUNT', 1, 41),
  ('FIRST_POST', '첫 이야기', '첫 게시글을 작성하세요.', 'SPECIAL', 'COMMON', 30, false, 'POST_COUNT', 1, 42)
ON CONFLICT (code) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_created ON bookmarks(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_location_reviews_location ON location_reviews(location_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_location_reviews_user ON location_reviews(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_travel_reviews_reviewee ON travel_reviews(reviewee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_travel_reviews_match ON travel_reviews(match_request_id);
CREATE INDEX IF NOT EXISTS idx_point_transactions_user ON point_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_achievements_user ON user_achievements(user_id);
`;

let initialized = false;

export const initializeDatabase = async (): Promise<boolean> => {
  if (initialized) return true;
  if (!isDatabaseConfigured()) {
    console.warn('[DB] DB_URL / DATABASE_URL is not configured; skipping schema initialization.');
    return false;
  }

  try {
    await query(SCHEMA_SQL);
    try {
      await query(ENGAGEMENT_SCHEMA_SQL);
    } catch (err) {
      console.error(
        '[DB] Engagement schema initialization failed:',
        err instanceof Error ? err.message : err
      );
    }
    initialized = true;
    console.log('[DB] Schema verified / initialized successfully.');
    return true;
  } catch (err) {
    console.error('[DB] Schema initialization failed:', err instanceof Error ? err.message : err);
    return false;
  }
};
