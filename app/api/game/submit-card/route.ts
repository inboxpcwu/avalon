import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { roomId, card } = await req.json(); // card: 'success' | 'fail'
  if (!roomId || !['success', 'fail'].includes(card)) {
    return NextResponse.json({ error: 'Invalid card or payload' }, { status: 400 });
  }

  const adminSupabase = createAdminClient();
  const { data: room } = await supabase.from('rooms').select('*').eq('id', roomId).single();
  const { data: secret } = await adminSupabase.from('player_secrets').select('*').eq('player_id', user.id).single();
  
  if (!room || room.status !== 'active') return NextResponse.json({ error: 'Invalid room' }, { status: 400 });
  if (secret?.allegiance === 'good' && card === 'fail') {
    return NextResponse.json({ error: 'Good players cannot play Fail cards.' }, { status: 403 });
  }

  const { data: q } = await supabase.from('quests').select('*').eq('room_id', roomId).eq('quest_number', room.current_quest).single();
  if (!q || q.status !== 'on_quest') return NextResponse.json({ error: 'Not in quest phase' }, { status: 400 });

  const { data: proposal } = await supabase.from('quest_proposals').select('id').eq('quest_id', q.id).eq('status', 'approved').single();
  if (!proposal) return NextResponse.json({ error: 'No approved team' }, { status: 400 });

  const { data: member } = await supabase.from('proposal_members').select('*').eq('proposal_id', proposal.id).eq('player_id', user.id).single();
  if (!member) return NextResponse.json({ error: 'You are not on the quest team' }, { status: 403 });

  // Insert card
  const { error: insertErr } = await adminSupabase.from('quest_cards').upsert({
    quest_id: q.id,
    player_id: user.id,
    card: card
  }, { onConflict: 'quest_id, player_id' });

  if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 500 });

  // Check completion
  const { count: teamCount } = await supabase.from('proposal_members').select('*', { count: 'exact', head: true }).eq('proposal_id', proposal.id);
  const { count: cardCount } = await adminSupabase.from('quest_cards').select('*', { count: 'exact', head: true }).eq('quest_id', q.id);

  if (cardCount === teamCount) {
    const { data: allCards } = await adminSupabase.from('quest_cards').select('card').eq('quest_id', q.id);
    const fails = allCards!.filter(c => c.card === 'fail').length;
    const isSuccess = fails < q.required_fails;

    await adminSupabase.from('quests').update({ 
      fail_count: fails, 
      result_revealed: true,
      status: isSuccess ? 'success' : 'fail'
    }).eq('id', q.id);

    let newGoodWins = room.good_wins + (isSuccess ? 1 : 0);
    let newEvilWins = room.evil_wins + (!isSuccess ? 1 : 0);
    let nextStatus = room.status;
    let nextQuest = room.current_quest;

    if (newGoodWins >= 3) nextStatus = 'assassination';
    else if (newEvilWins >= 3) nextStatus = 'finished';
    else nextQuest += 1;

    const { data: players } = await supabase.from('players').select('id, seat_order').eq('room_id', roomId).order('seat_order', { ascending: true });
    const curLeaderIdx = players!.findIndex(p => p.id === room.current_leader_id);
    const nextLeaderIdx = (curLeaderIdx + 1) % players!.length;

    await adminSupabase.from('rooms').update({
      good_wins: newGoodWins,
      evil_wins: newEvilWins,
      status: nextStatus,
      current_quest: nextQuest,
      rejection_count: 0,
      current_leader_id: players![nextLeaderIdx].id,
      last_active_at: new Date().toISOString()
    }).eq('id', roomId);
  }

  return NextResponse.json({ success: true });
}
