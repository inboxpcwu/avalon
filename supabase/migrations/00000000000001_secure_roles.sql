-- We separate secrets into their own table to prevent Supabase Realtime from broadcasting roles to all clients when row updates.
CREATE TABLE IF NOT EXISTS player_secrets (
  player_id UUID PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  allegiance player_allegiance NOT NULL
);

ALTER TABLE player_secrets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Players can view own secrets" 
  ON player_secrets FOR SELECT 
  USING (auth.uid() = player_id);

-- Optional: If the game is finished, we could let anyone view secrets, but we can do that via server.

-- Remove columns from players to strictly enforce security
ALTER TABLE players DROP COLUMN IF EXISTS role;
ALTER TABLE players DROP COLUMN IF EXISTS allegiance;
