# Avalon Online — Project Specification

## Overview

A real-time multiplayer web application for playing the social deduction board game *The Resistance: Avalon* online. Players join a shared room, receive secret roles, and play through the full game loop — team proposals, voting, quests, and the assassination phase — entirely in the browser.

**Tech Stack**: TypeScript, Next.js (App Router), Supabase, Vercel

---

## Goals

- Support 5–10 players in a shared game room with no account required
- All secret information (roles, quest cards) handled server-side; never exposed to wrong clients
- Real-time UI updates across all players using Supabase Realtime
- Mobile-friendly layout
- Stateful enough that players can reconnect after dropping

---

## Feature List

### 1. Lobby & Room Management

- **Create Room**: Any player can create a new room. A unique 6-character room code is generated server-side. The creator becomes the Host.
- **Join Room**: Players enter a room code or follow a shareable link (`/room/[code]`). They set a display name on join.
- **Player List**: The lobby shows all connected players with their display names and ready status.
- **Host Controls**: The Host configures which optional roles to include (Merlin, Percival, Mordred, Morgana, Assassin) and starts the game when all players are ready.
- **Ready-Up System**: Each player marks themselves ready. The Start Game button is enabled only when all players are ready and the player count is valid (5–10).
- **Room Expiry**: Rooms are automatically cleaned up after 24 hours of inactivity via a scheduled job.

### 2. Role Assignment & Night Phase

- **Server-Side Role Assignment**: On game start, roles are assigned randomly server-side using the Supabase service role key. Role data is stored in the `players` table but only readable by each player via RLS policy.
- **Role Reveal**: Each player sees a private role card (name, allegiance, special ability description).
- **Night Phase Sequence**: A timed, multi-step reveal orchestrated by incrementing a `night_step` value on the `rooms` table. Steps include:
  1. "Everyone close your eyes."
  2. "Minions of Mordred, open your eyes." (Evil players see each other; Mordred excluded if present)
  3. "Close your eyes."
  4. "Merlin, open your eyes." (Merlin sees Evil players, except Mordred)
  5. "Close your eyes."
  6. "Percival, open your eyes." (Percival sees Merlin and Morgana, indistinguishable)
  7. "Close your eyes."
  8. "Everyone may open your eyes."
- Each client reacts to `night_step` via Realtime and renders the appropriate overlay.

### 3. Team Selection Phase

- The current **Leader** is indicated by a crown icon on the player list.
- The Leader selects the required number of players for the quest (varies by quest number and player count — see Quest Size Table below).
- Selected players are highlighted. The Leader submits the proposal.
- A proposal history panel shows all previous proposals for the current quest.

**Quest Size Table** (number of players on quest team):

| Quest | 5p | 6p | 7p | 8p | 9p | 10p |
|-------|----|----|----|----|----|----|
| 1     | 2  | 2  | 2  | 3  | 3  | 3  |
| 2     | 3  | 3  | 3  | 4  | 4  | 4  |
| 3     | 2  | 4  | 3  | 4  | 4  | 4  |
| 4     | 3  | 3  | 4  | 5  | 5  | 5  |
| 5     | 3  | 4  | 4  | 5  | 5  | 5  |

Quests 4 in 7p+ games require **2 Fail cards** to fail.

### 4. Voting Phase

- All players simultaneously vote **Approve** or **Reject** on the proposed team.
- Votes are submitted privately and stored immediately, but not broadcast.
- Once all votes are submitted, a server-side trigger flips `votes_revealed = true` on the quest row.
- All clients see the reveal simultaneously via Realtime: each player's vote is shown with their name.
- If the majority approves → proceed to Quest Phase.
- If rejected → leadership passes clockwise; rejection counter increments.
- If 5 consecutive proposals are rejected → **Evil wins immediately**.

### 5. Quest Phase

- Only players on the approved team see the quest card UI (Success / Fail).
- Non-team players see a waiting screen.
- Evil players may play either card; Good players may only play Success.
- Cards are submitted privately. The server shuffles and reveals only the count of Fail cards (not who played what).
- Quest result (Success or Failure) is recorded and displayed to all players.

### 6. Score Tracking & Quest Progression

- A persistent quest tracker is visible throughout the game showing outcomes of completed quests (Success / Fail / Pending).
- The current quest number and current leader are always visible.
- After each quest, leadership passes clockwise and the next round begins.
- The game ends when either side reaches 3 wins.

### 7. Assassination Phase

- Triggered when Good completes 3 successful quests.
- The **Assassin** player receives a special UI to select any player and confirm the assassination.
- All other players see a waiting screen.
- If the Assassin selects Merlin → **Evil wins**.
- If they select any other player → **Good wins**.

### 8. Game End & Summary

- Winning faction is announced with a full-screen result screen.
- All player roles are revealed.
- A quest-by-quest summary is displayed (team members, vote results, quest outcome).
- Host can start a new game with the same players (resets room to lobby state).

---

## Technical Architecture

### Database Schema (Supabase / PostgreSQL)

#### `rooms`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `code` | `text` UNIQUE | 6-character join code |
| `host_id` | `uuid` FK → players | |
| `status` | `enum` | `lobby`, `night_phase`, `active`, `assassination`, `finished` |
| `config` | `jsonb` | Enabled roles, player count |
| `night_step` | `int` | Current step in night phase sequence |
| `current_quest` | `int` | 1–5 |
| `current_leader_id` | `uuid` FK → players | |
| `rejection_count` | `int` | Consecutive rejections on current quest |
| `good_wins` | `int` | |
| `evil_wins` | `int` | |
| `created_at` | `timestamptz` | |
| `last_active_at` | `timestamptz` | Updated on any game action |

#### `players`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | Matches Supabase anonymous auth UID |
| `room_id` | `uuid` FK → rooms | |
| `display_name` | `text` | |
| `role` | `text` | Null until game starts; RLS: readable only by self |
| `allegiance` | `enum` | `good`, `evil`; RLS: readable only by self |
| `is_ready` | `bool` | |
| `is_connected` | `bool` | Updated via Realtime Presence |
| `seat_order` | `int` | Determines leadership rotation |

#### `quests`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `room_id` | `uuid` FK | |
| `quest_number` | `int` | 1–5 |
| `required_fails` | `int` | 1 or 2 |
| `status` | `enum` | `pending`, `voting`, `on_quest`, `success`, `fail` |
| `votes_revealed` | `bool` | Flipped server-side when all votes submitted |
| `result_revealed` | `bool` | Flipped server-side when all quest cards submitted |
| `fail_count` | `int` | Revealed after quest; not per-player |

#### `quest_proposals`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `quest_id` | `uuid` FK | |
| `leader_id` | `uuid` FK → players | |
| `proposal_number` | `int` | 1–5 within a quest |
| `status` | `enum` | `pending`, `approved`, `rejected` |

#### `proposal_members`
| Column | Type | Notes |
|---|---|---|
| `proposal_id` | `uuid` FK | |
| `player_id` | `uuid` FK | |

#### `votes`
| Column | Type | Notes |
|---|---|---|
| `proposal_id` | `uuid` FK | |
| `player_id` | `uuid` FK | |
| `vote` | `enum` | `approve`, `reject` |
| RLS | | Readable only after `votes_revealed = true` on parent quest |

#### `quest_cards`
| Column | Type | Notes |
|---|---|---|
| `quest_id` | `uuid` FK | |
| `player_id` | `uuid` FK | |
| `card` | `enum` | `success`, `fail` |
| RLS | | **Never readable by clients**; service role only |

#### `game_events`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `room_id` | `uuid` FK | |
| `event_type` | `text` | e.g. `quest_start`, `vote_cast`, `quest_result` |
| `payload` | `jsonb` | |
| `created_at` | `timestamptz` | |

---

### Row-Level Security (RLS) Policies

| Table | Policy |
|---|---|
| `players.role` | Readable only by `auth.uid() = id` |
| `players.allegiance` | Readable only by `auth.uid() = id` |
| `votes` | Readable only when `quests.votes_revealed = true` |
| `quest_cards` | **No client read access.** Service role only. |
| `rooms` | Readable by all players in the room |
| `game_events` | Readable by all players in the room |

---

### Next.js App Router Structure

```
app/
├── page.tsx                   # Landing page: create or join a room
├── room/
│   └── [code]/
│       ├── page.tsx           # Main game screen (server component, hydrates state)
│       ├── lobby/             # Lobby sub-view
│       ├── night-phase/       # Night phase overlay
│       └── game/              # Active game view
├── api/
│   ├── room/
│   │   ├── create/route.ts    # Creates room, returns code
│   │   └── join/route.ts      # Validates code, creates player record
│   ├── game/
│   │   ├── start/route.ts     # Assigns roles server-side, sets status → night_phase
│   │   ├── propose-team/route.ts
│   │   ├── submit-vote/route.ts
│   │   ├── submit-card/route.ts  # Handles quest card; triggers result if all submitted
│   │   ├── advance-night/route.ts  # Increments night_step
│   │   └── assassinate/route.ts
│   └── admin/
│       └── cleanup/route.ts   # Called by Vercel Cron to delete stale rooms
```

All sensitive mutations go through API routes using the Supabase **service role key** (server-only, never in client bundles).

---

### Realtime Strategy

Use Supabase Realtime to subscribe to:

| Subscription | Trigger |
|---|---|
| `rooms` row changes | Phase transitions, night step advances, leader changes |
| `players` row changes | Ready status, connection status |
| `quests` row changes | New quest start, `votes_revealed`, `result_revealed` |
| `quest_proposals` inserts | New team proposal submitted |
| `votes` inserts | Vote count (not content) until revealed |
| Presence channel | Track who is online in the room |

The client never polls. All state updates flow through Realtime subscriptions.

---

### Authentication

Use **Supabase Anonymous Auth**. On first visit, each browser receives a stable anonymous session (UUID). No email or password required.

- Players set a display name stored in the `players` table, not in auth metadata.
- RLS policies use `auth.uid()` to scope data access.
- If a player clears their browser storage, they lose access to their role and must rejoin as a new player. (Host can kick disconnected ghost players from the lobby.)

---

### Reconnection Handling

- On load of `/room/[code]`, the server component fetches full current game state and passes it as props.
- Supabase Realtime **Presence** tracks which player UUIDs are currently connected.
- Disconnected players are shown as greyed-out in the player list.
- If a player on the active quest team disconnects, the Host sees an option to remove them (which may trigger a re-vote or re-proposal, depending on game phase).
- A disconnected player who reconnects within the same browser session (same anonymous auth UUID) is automatically restored to their role and game state.

---

### Vercel Configuration

- **Edge Runtime**: API routes for vote submission and card submission (low-latency, high-frequency).
- **Node.js Runtime**: Role assignment route (uses `crypto` for secure shuffle).
- **Environment Variables**:
  - `SUPABASE_URL` (public)
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public, client-safe)
  - `SUPABASE_SERVICE_ROLE_KEY` (server-only, never exposed to client)
- **Cron Job**: `DELETE FROM rooms WHERE last_active_at < NOW() - INTERVAL '24 hours'` — scheduled daily via `vercel.json`.

---

## Security Considerations

| Risk | Mitigation |
|---|---|
| Player reads another player's role | RLS policy on `players.role` scoped to `auth.uid()` |
| Client deduces Fail card author | Only fail *count* is stored in `quests.fail_count`; `quest_cards` table has no client read access |
| Non-leader submits team proposal | API route validates `current_leader_id = auth.uid()` server-side |
| Non-team-member submits quest card | API route cross-checks `proposal_members` before accepting card |
| Player submits two votes | Unique constraint on `(proposal_id, player_id)` in `votes` table |
| Malicious vote count reveal | `votes_revealed` is flipped only by the server after counting, never by client |
| Service role key leakage | Key is only used in API routes (server runtime); never imported by client components |

---

## Suggested Build Order

1. **Phase 1 — Lobby**: Room creation, join by code, display names, ready-up, player list with presence.
2. **Phase 2 — Roles & Night Phase**: Server-side role assignment, RLS setup, night phase sequence UI.
3. **Phase 3 — One Full Quest Loop**: Team proposal → voting → quest cards → result reveal.
4. **Phase 4 — Full Game**: Repeat quest loop, score tracking, win condition detection.
5. **Phase 5 — Assassination**: Assassination UI, final outcome screen, role reveal.
6. **Phase 6 — Polish**: Reconnection handling, room cleanup cron, mobile layout, animations, error states.

---

## Out of Scope (v1)

- Persistent user accounts or game history
- Spectator mode
- In-game chat
- Custom role variants beyond the standard Avalon set
- Voice/video integration
- Internationalization