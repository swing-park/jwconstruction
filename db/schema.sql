-- 포트폴리오 사례 테이블 (Cloudflare D1 / SQLite)
-- 적용: npx wrangler d1 execute jwconstruction --remote --file=db/schema.sql
CREATE TABLE IF NOT EXISTS projects (
  id          TEXT PRIMARY KEY,                 -- res-037, com-008, mnt-012
  category    TEXT NOT NULL CHECK (category IN ('residential', 'commercial', 'maintenance')),
  title       TEXT NOT NULL,
  size        TEXT,                             -- 24평
  location    TEXT,                             -- 서울 노원구
  description TEXT NOT NULL DEFAULT '',
  photos      TEXT NOT NULL DEFAULT '[]',       -- 사진 경로 JSON 배열 (R2 키 앞에 "/"), 순서 = 표시 순서
  cover       TEXT,                             -- 대표 사진 경로 (photos 중 하나)
  video_url   TEXT,                             -- 시공 완료 영상 유튜브 링크 (선택)
  sort_order  INTEGER NOT NULL DEFAULT 0,       -- 목록 순서 (작을수록 앞)
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2026-12 추가 (이미 만든 DB에는 한 번 실행): ALTER TABLE projects ADD COLUMN video_url TEXT;

CREATE INDEX IF NOT EXISTS idx_projects_category_order ON projects (category, sort_order);
