import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { roomId } = await req.json();

  const { data: room } = await supabase.from('rooms').select('id, host_id, night_step').eq('id', roomId).single();
  
  if (!room) return NextResponse.json({ error: 'Room not found' }, { status: 404 });
  if (room.host_id !== user.id) return NextResponse.json({ error: 'Only Host can orchestrate night' }, { status: 403 });

  const nextStep = room.night_step + 1;
  const adminSupabase = createAdminClient();

  if (nextStep >= 9) {
    // Night is over, transition to active game
    await adminSupabase.from('rooms').update({ 
      status: 'active',
      night_step: nextStep
    }).eq('id', room.id);
  } else {
    // Just advance step
    await adminSupabase.from('rooms').update({ 
      night_step: nextStep
    }).eq('id', room.id);
  }

  return NextResponse.json({ success: true, night_step: nextStep });
}
