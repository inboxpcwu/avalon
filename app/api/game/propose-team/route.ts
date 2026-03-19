import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { getQuestSize } from '@/lib/game';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { roomId, selectedPlayerIds } = await req.json();

  if (!roomId || !selectedPlayerIds || !Array.isArray(selectedPlayerIds)) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  // Verify room
  const { data: room } = await supabase.from('rooms').select('*').eq('id', roomId).single();
  if (!room || room.status !== 'active') {
    return NextResponse.json({ error: 'Invalid room state' }, { status: 400 });
  }

  if (room.current_leader_id !== user.id) {
    return NextResponse.json({ error: 'Only leader can propose' }, { status: 403 });
  }

  const { data: q } = await supabase.from('quests')
    .select('*')
    .eq('room_id', roomId)
    .eq('quest_number', room.current_quest)
    .single();

  if (!q || q.status !== 'pending') {
    return NextResponse.json({ error: 'Quest is not in pending state' }, { status: 400 });
  }

  // Validate player count
  const { count } = await supabase.from('players').select('*', { count: 'exact', head: true }).eq('room_id', roomId);
  const requiredSize = getQuestSize(count || 0, room.current_quest);

  if (selectedPlayerIds.length !== requiredSize) {
    return NextResponse.json({ error: `Must select exactly ${requiredSize} players` }, { status: 400 });
  }

  const adminSupabase = createAdminClient();

  // Insert proposal
  const { data: proposal, error: propErr } = await adminSupabase.from('quest_proposals').insert({
    quest_id: q.id,
    leader_id: user.id,
    proposal_number: room.rejection_count + 1,
    status: 'pending'
  }).select('id').single();

  if (propErr) return NextResponse.json({ error: propErr.message }, { status: 500 });

  // Insert proposal members
  const members = selectedPlayerIds.map(pid => ({ proposal_id: proposal.id, player_id: pid }));
  await adminSupabase.from('proposal_members').insert(members);

  // Update quest status to voting
  await adminSupabase.from('quests').update({ status: 'voting' }).eq('id', q.id);

  // Notify real-time by updating room last_active_at (trigger handles this, but forcing just in case)
  await adminSupabase.from('rooms').update({ last_active_at: new Date().toISOString() }).eq('id', roomId);

  return NextResponse.json({ success: true });
}
