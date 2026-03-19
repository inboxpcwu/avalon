import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { roomId } = await req.json();
  if (!roomId) return NextResponse.json({ error: 'Missing roomId' }, { status: 400 });

  const adminSupabase = createAdminClient();
  const { data: mySecret } = await adminSupabase.from('player_secrets').select('*').eq('player_id', user.id).single();
  
  if (!mySecret) return NextResponse.json({ vision: [] });

  const { data: players } = await adminSupabase.from('players').select('id').eq('room_id', roomId);
  const playerIds = players?.map(p => p.id) || [];
  
  const { data: allSecrets } = await adminSupabase.from('player_secrets').select('*').in('player_id', playerIds);
  
  const visionList: string[] = [];
  const role = mySecret.role;
  const allegiance = mySecret.allegiance;
  
  if (allegiance === 'evil') {
    // The spec specifically states: "Evil players see each other; Mordred excluded if present"
    const visible = allSecrets!.filter(s => s.player_id !== user.id && s.allegiance === 'evil' && s.role !== 'Mordred');
    visionList.push(...visible.map(s => s.player_id));
  }
  
  if (role === 'Merlin') {
    // Sees Evil EXCEPT Mordred
    const visible = allSecrets!.filter(s => s.player_id !== user.id && s.allegiance === 'evil' && s.role !== 'Mordred');
    visionList.push(...visible.map(s => s.player_id));
  }
  
  if (role === 'Percival') {
    // Sees Merlin and Morgana
    const visible = allSecrets!.filter(s => s.player_id !== user.id && (s.role === 'Merlin' || s.role === 'Morgana'));
    visionList.push(...visible.map(s => s.player_id));
  }
  
  // Return deduped list of visible player IDs
  return NextResponse.json({ vision: Array.from(new Set(visionList)) });
}
