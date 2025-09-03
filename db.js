
import Database from 'better-sqlite3'

const db = new Database('data.sqlite')
db.pragma('journal_mode = wal')

db.exec(`
CREATE TABLE IF NOT EXISTS original_names (
  guild_id TEXT NOT NULL,
  user_id  TEXT NOT NULL,
  original_nick TEXT,        -- null이면 원래 별명 없음(서버 닉네임 미설정)
  PRIMARY KEY (guild_id, user_id)
);
`)

export const getOriginal = db.prepare(`
SELECT original_nick FROM original_names WHERE guild_id = ? AND user_id = ?
`)

export const setOriginalIfAbsent = db.prepare(`
INSERT INTO original_names (guild_id, user_id, original_nick)
VALUES (?, ?, ?)
ON CONFLICT(guild_id, user_id) DO NOTHING
`)

export const clearOriginal = db.prepare(`
DELETE FROM original_names WHERE guild_id = ? AND user_id = ?
`)
