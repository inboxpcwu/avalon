import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { roomId, vote } = await req.json();
  if (!roomId || !['approve', 'reject'].includes(vote)) {
    return NextResponse.json({ error: 'Invalid vote or payload' }, { status: 400 });
  }

  // 1. Check room
  const { data: room } = await supabase.from('rooms').select('*').eq('id', roomId).single();
  if (!room || room.status !== 'active') return NextResponse.json({ error: 'Invalid room state' }, { status: 400 });

  // 2. Fetch current quest
  const { data: q } = await supabase.from('quests')
    .select('*')
    .eq('room_id', roomId)
    .eq('quest_number', room.current_quest)
    .single();

  if (!q || q.status !== 'voting') return NextResponse.json({ error: 'Not in voting phase' }, { status: 400 });

  // 3. Fetch current proposal
  const { data: proposal } = await supabase.from('quest_proposals')
    .select('id')
    .eq('quest_id', q.id)
    .eq('proposal_number', room.rejection_count + 1)
    .single();

  if (!proposal) return NextResponse.json({ error: 'Proposal not found' }, { status: 400 });

  const adminSupabase = createAdminClient();

  // 4. Insert vote
  const { error: insertErr } = await adminSupabase.from('votes').upsert({
    proposal_id: proposal.id,
    player_id: user.id,
    vote: vote
  }, { onConflict: 'proposal_id, player_id' });

  if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 500 });

  // 5. Check if all votes are in
  const { count: playerCount } = await supabase.from('players').select('*', { count: 'exact', head: true }).eq('room_id', roomId);
  const { count: voteCount } = await adminSupabase.from('votes').select('*', { count: 'exact', head: true }).eq('proposal_id', proposal.id);

  if (voteCount === playerCount) {
    // Reveal votes
    await adminSupabase.from('quests').update({ votes_revealed: true }).eq('id', q.id);

    // Calculate outcome
    const { data: allVotes } = await adminSupabase.from('votes').select('vote').eq('proposal_id', proposal.id);
    const approves = allVotes!.filter(v => v.vote === 'approve').length;
    const isApproved = approves > (playerCount! / 2);

    if (isApproved) {
      // Proceed to quest phase
      await adminSupabase.from('quest_proposals').update({ status: 'approved' }).eq('id', proposal.id);
      await adminSupabase.from('quests').update({ status: 'on_quest' }).eq('id', q.id);
    } else {
      // Reject and pass leadership
      await adminSupabase.from('quest_proposals').update({ status: 'rejected' }).eq('id', proposal.id);
      
      const newRejects = room.rejection_count + 1;
      if (newRejects >= 5) {
        // Evil wins immediately due to 5 rejections
        await adminSupabase.from('rooms').update({
          status: 'finished',
          evil_wins: 3, // Arbitrary marker for win condition, or set a winner flag
          rejection_count: 5
        }).eq('id', roomId);
      } else {
        // Rotate leader
        const { data: players } = await supabase.from('players').select('id, seat_order').eq('room_id', roomId).order('seat_order', { ascending: true });
        const curLeaderIdx = players!.findIndex(p => p.id === room.current_leader_id);
        const nextLeaderIdx = (curLeaderIdx + 1) % players!.length;
        
        await adminSupabase.from('rooms').update({
          current_leader_id: players![nextLeaderIdx].id,
          rejection_count: newRejects
        }).eq('id', roomId);

        // Reset quest status to pending to propose again
        await adminSupabase.from('quests').update({ status: 'pending', votes_revealed: false }).eq('id', q.id);
      }
    }
  }

  return NextResponse.json({ success: true, allVoted: voteCount === playerCount });
}
