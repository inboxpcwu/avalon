import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import crypto from 'crypto';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { roomId } = await req.json();
  if (!roomId) return NextResponse.json({ error: 'Missing roomId' }, { status: 400 });

  // Verify host and room state
  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .single();

  if (roomError || !room) return NextResponse.json({ error: 'Room not found' }, { status: 404 });
  if (room.host_id !== user.id) return NextResponse.json({ error: 'Only Host can start' }, { status: 403 });
  if (room.status !== 'lobby') return NextResponse.json({ error: 'Already started' }, { status: 400 });

  // Get players
  const { data: players } = await supabase.from('players').select('*').eq('room_id', roomId);
  const count = players?.length || 0;
  if (count < 5 || count > 10) return NextResponse.json({ error: 'Need 5-10 players' }, { status: 400 });

  if (players?.some(p => !p.is_ready)) return NextResponse.json({ error: 'Not all players ready' }, { status: 400 });

  // Determine evil count
  const evilCounts: Record<number, number> = { 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4 };
  const evilCount = evilCounts[count];
  const goodCount = count - evilCount;

  // Gather roles from config
  const config = room.config || {};
  const roles = [];

  // Assign evil roles
  if (config.Assassin) roles.push({ role: 'Assassin', allegiance: 'evil' });
  if (config.Morgana) roles.push({ role: 'Morgana', allegiance: 'evil' });
  if (config.Mordred) roles.push({ role: 'Mordred', allegiance: 'evil' });
  while (roles.filter(r => r.allegiance === 'evil').length < evilCount) {
    roles.push({ role: 'Minion of Mordred', allegiance: 'evil' });
  }

  // Assign good roles
  if (config.Merlin) roles.push({ role: 'Merlin', allegiance: 'good' });
  if (config.Percival) roles.push({ role: 'Percival', allegiance: 'good' });
  while (roles.filter(r => r.allegiance === 'good').length < goodCount) {
    roles.push({ role: 'Loyal Servant of Arthur', allegiance: 'good' });
  }

  // Over-selection handling (fallback to basic if config exceeds counts)
  if (roles.filter(r => r.allegiance === 'evil').length > evilCount || roles.filter(r => r.allegiance === 'good').length > goodCount) {
    return NextResponse.json({ error: 'Invalid role configuration for player count' }, { status: 400 });
  }

  // Shuffle roles securely using node crypto
  const shuffledRoles = [...roles];
  for (let i = shuffledRoles.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [shuffledRoles[i], shuffledRoles[j]] = [shuffledRoles[j], shuffledRoles[i]];
  }

  // Apply to players using Admin client
  const adminSupabase = createAdminClient();
  const insertPromises = players!.map((p, index) => {
    return adminSupabase.from('player_secrets').insert({
      player_id: p.id,
      role: shuffledRoles[index].role,
      allegiance: shuffledRoles[index].allegiance
    });
  });
  
  await Promise.all(insertPromises);

  // Initialize Quests 1-5
  const questsToInsert = [1, 2, 3, 4, 5].map(qNum => {
    return {
      room_id: roomId,
      quest_number: qNum,
      required_fails: (qNum === 4 && count >= 7) ? 2 : 1,
      status: 'pending'
    };
  });
  await adminSupabase.from('quests').insert(questsToInsert);

  // Update room status
  const firstLeader = players![crypto.randomInt(0, count)].id;
  await adminSupabase.from('rooms').update({ 
    status: 'night_phase',
    night_step: 1,
    current_leader_id: firstLeader
  }).eq('id', roomId);

  return NextResponse.json({ success: true });
}
