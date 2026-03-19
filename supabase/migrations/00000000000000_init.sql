-- Create Enums
CREATE TYPE room_status AS ENUM ('lobby', 'night_phase', 'active', 'assassination', 'finished');
CREATE TYPE player_allegiance AS ENUM ('good', 'evil');
CREATE TYPE quest_status AS ENUM ('pending', 'voting', 'on_quest', 'success', 'fail');
CREATE TYPE proposal_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE vote_cast AS ENUM ('approve', 'reject');
CREATE TYPE quest_card AS ENUM ('success', 'fail');

-- Create Tables
CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  host_id UUID, -- FK will be added after players table
  status room_status NOT NULL DEFAULT 'lobby',
  config JSONB NOT NULL DEFAULT '{}',
  night_step INT NOT NULL DEFAULT 0,
  current_quest INT NOT NULL DEFAULT 1,
  current_leader_id UUID, -- FK will be added after players table
  rejection_count INT NOT NULL DEFAULT 0,
  good_wins INT NOT NULL DEFAULT 0,
  evil_wins INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE players (
  id UUID PRIMARY KEY, -- Maps to auth.uid()
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT,
  allegiance player_allegiance,
  is_ready BOOLEAN NOT NULL DEFAULT FALSE,
  is_connected BOOLEAN NOT NULL DEFAULT TRUE,
  seat_order INT
);

-- Add Circular FKs to rooms
ALTER TABLE rooms ADD CONSTRAINT fk_rooms_host FOREIGN KEY (host_id) REFERENCES players(id) ON DELETE SET NULL;
ALTER TABLE rooms ADD CONSTRAINT fk_rooms_leader FOREIGN KEY (current_leader_id) REFERENCES players(id) ON DELETE SET NULL;

CREATE TABLE quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE NOT NULL,
  quest_number INT NOT NULL CHECK (quest_number BETWEEN 1 AND 5),
  required_fails INT NOT NULL DEFAULT 1,
  status quest_status NOT NULL DEFAULT 'pending',
  votes_revealed BOOLEAN NOT NULL DEFAULT FALSE,
  result_revealed BOOLEAN NOT NULL DEFAULT FALSE,
  fail_count INT
);

CREATE TABLE quest_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quest_id UUID REFERENCES quests(id) ON DELETE CASCADE NOT NULL,
  leader_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
  proposal_number INT NOT NULL CHECK (proposal_number BETWEEN 1 AND 5),
  status proposal_status NOT NULL DEFAULT 'pending'
);

CREATE TABLE proposal_members (
  proposal_id UUID REFERENCES quest_proposals(id) ON DELETE CASCADE NOT NULL,
  player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
  PRIMARY KEY (proposal_id, player_id)
);

CREATE TABLE votes (
  proposal_id UUID REFERENCES quest_proposals(id) ON DELETE CASCADE NOT NULL,
  player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
  vote vote_cast NOT NULL,
  PRIMARY KEY (proposal_id, player_id)
);

CREATE TABLE quest_cards (
  quest_id UUID REFERENCES quests(id) ON DELETE CASCADE NOT NULL,
  player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
  card quest_card NOT NULL,
  PRIMARY KEY (quest_id, player_id)
);

CREATE TABLE game_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Row Level Security (RLS) Setup

-- 1. Enable RLS on all tables
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE quest_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposal_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quest_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_events ENABLE ROW LEVEL SECURITY;

-- 2. Define Policies
-- Rooms: Everyone can view rooms
CREATE POLICY "Rooms are viewable by everyone" ON rooms FOR SELECT USING (true);
CREATE POLICY "Rooms are insertable by authenticated users" ON rooms FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Rooms are updatable by host" ON rooms FOR UPDATE USING (host_id = auth.uid());

-- Players: Public player info is readable, but role/allegiance should theoretically be hidden.
-- Since Supabase Realtime doesn't filter by column via RLS, we allow SELECT on the table.
-- We will enforce role secrecy by NOT reading it directly in the client via realtime, and using a separate secret fetch endpoint,
-- or strictly enforcing `role` only accessible by auth.uid().
CREATE POLICY "Players can view all players" ON players FOR SELECT USING (true);
CREATE POLICY "Players can insert themselves" ON players FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Players can update themselves" ON players FOR UPDATE USING (auth.uid() = id);

-- Quests, Proposals, Proposal Members, Game Events: Readable by everyone
CREATE POLICY "Everyone can view quests" ON quests FOR SELECT USING (true);
CREATE POLICY "Everyone can view proposals" ON quest_proposals FOR SELECT USING (true);
CREATE POLICY "Everyone can view proposal members" ON proposal_members FOR SELECT USING (true);
CREATE POLICY "Everyone can view events" ON game_events FOR SELECT USING (true);

-- Votes: Readable only when votes_revealed is true on the parent quest
CREATE POLICY "Votes are hidden until revealed" ON votes FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM quest_proposals qp
    JOIN quests q ON q.id = qp.quest_id
    WHERE qp.id = votes.proposal_id AND q.votes_revealed = true
  )
);
CREATE POLICY "Players can cast vote" ON votes FOR INSERT WITH CHECK (auth.uid() = player_id);

-- Quest Cards: Never readable by clients (Service Role only)
-- We do NOT create a SELECT policy for quest_cards. This defaults to DENY for anon/authenticated roles.

-- Setup Functions and Triggers
-- E.g. updating last_active_at on room activity
CREATE OR REPLACE FUNCTION update_room_last_active()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE rooms SET last_active_at = NOW() WHERE id = NEW.room_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_quest_proposal
  AFTER INSERT OR UPDATE ON quest_proposals
  FOR EACH ROW EXECUTE FUNCTION update_room_last_active();

CREATE TRIGGER on_vote
  AFTER INSERT ON votes
  FOR EACH ROW EXECUTE FUNCTION update_room_last_active();
