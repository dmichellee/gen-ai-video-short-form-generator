-- PostgreSQL schema for AWS Shorts application
-- Migrated from DynamoDB tables: History, Highlight, Gallery

-- History table (replaces DynamoDB History table)
-- PK: id (auto-generated UUID)
CREATE TABLE IF NOT EXISTS history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_name VARCHAR(255) NOT NULL,
    model_id VARCHAR(255) NOT NULL,
    shortified BOOLEAN NOT NULL DEFAULT false,
    stage INTEGER NOT NULL DEFAULT 0,
    number_of_videos INTEGER NOT NULL DEFAULT 1,
    theme VARCHAR(255) NOT NULL DEFAULT 'general',
    video_length INTEGER NOT NULL DEFAULT 60,
    owner VARCHAR(255),
    shot_changes JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Highlight table (replaces DynamoDB Highlight table)
-- Composite PK: (video_name, index) maps to DynamoDB's (VideoName, Index)
CREATE TABLE IF NOT EXISTS highlight (
    video_name VARCHAR(255) NOT NULL,
    index VARCHAR(50) NOT NULL,
    duration INTEGER,
    question TEXT,
    text TEXT,
    timeframes TEXT,
    owner VARCHAR(255),
    theme VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (video_name, index)
);

-- Gallery table (replaces DynamoDB Gallery table)
-- PK: id (auto-generated UUID), FK: history_id references history
CREATE TABLE IF NOT EXISTS gallery (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    history_id UUID NOT NULL REFERENCES history(id),
    highlight_id VARCHAR(255) NOT NULL,
    location VARCHAR(500) NOT NULL,
    question TEXT,
    text TEXT,
    type VARCHAR(50) DEFAULT 'gallery',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index on gallery(type, created_at DESC) replaces DynamoDB GSI for sorted queries
CREATE INDEX IF NOT EXISTS idx_gallery_type_created_at ON gallery(type, created_at DESC);

-- Index on highlight(video_name) for efficient lookups by video name
CREATE INDEX IF NOT EXISTS idx_highlight_video_name ON highlight(video_name);
