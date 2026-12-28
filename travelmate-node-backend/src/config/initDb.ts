/**
 * Idempotent PostgreSQL schema initializer for TravelMate Node.js Backend.
 * Ensures all core tables exist on fresh deployments (e.g. Fly.io) without breaking existing tables.
 */

import { query, isDatabaseConfigured } from './db';
import { ACCOUNT_SCHEMA_SQL } from './accountSchema';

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

let initialized = false;

export const initializeDatabase = async (): Promise<boolean> => {
  if (initialized) return true;
  if (!isDatabaseConfigured()) {
    console.warn('[DB] DB_URL / DATABASE_URL is not configured; skipping schema initialization.');
    return false;
  }

  try {
    await query(SCHEMA_SQL);
    await query(ACCOUNT_SCHEMA_SQL);
    initialized = true;
    console.log('[DB] Schema verified / initialized successfully.');
    return true;
  } catch (err) {
    console.error('[DB] Schema initialization failed:', err instanceof Error ? err.message : err);
    return false;
  }
};
