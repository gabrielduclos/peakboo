ALTER TABLE members
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'member' CHECK (role IN ('member','moderator'));

-- A removal revokes invite reuse for this account without invalidating links for others.
CREATE TABLE IF NOT EXISTS removed_room_members (
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  removed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(room_id,user_id)
);

CREATE INDEX IF NOT EXISTS removed_room_members_user ON removed_room_members(user_id);
