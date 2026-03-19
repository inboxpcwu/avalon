import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { roomId, targetId } = await req.json();

  const adminSupabase = createAdminClient();
  const { data: room } = await supabase.from('rooms').select('*').eq('id', roomId).single();
  const { data: secret } = await adminSupabase.from('player_secrets').select('*').eq('player_id', user.id).single();
  
  if (!room || room.status !== 'assassination') return NextResponse.json({ error: 'Not in assassination phase' }, { status: 400 });
  if (secret?.role !== 'Assassin') return NextResponse.json({ error: 'Only Assassin can assassinate' }, { status: 403 });

  const { data: targetSecret } = await adminSupabase.from('player_secrets').select('*').eq('player_id', targetId).single();
  if (!targetSecret) return NextResponse.json({ error: 'Target not found' }, { status: 404 });

  const caughtMerlin = targetSecret.role === 'Merlin';

  // Finish the game
  await adminSupabase.from('rooms').update({
    status: 'finished',
    evil_wins: caughtMerlin ? 3 : room.evil_wins,
    good_wins: caughtMerlin ? 0 : 3,
    last_active_at: new Date().toISOString()
  }).eq('id', roomId);

  return NextResponse.json({ success: true, caughtMerlin });
}
