import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { code, displayName } = await req.json();

  if (!code || !displayName || displayName.trim().length === 0) {
    return NextResponse.json({ error: 'Invalid data' }, { status: 400 });
  }

  // Find the room
  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .select('id, host_id, status')
    .eq('code', code)
    .single();

  if (roomError || !room) {
    return NextResponse.json({ error: 'Room not found' }, { status: 404 });
  }

  if (room.status !== 'lobby') {
    return NextResponse.json({ error: 'Game already in progress' }, { status: 403 });
  }

  // Check if player already exists
  const { data: existingPlayer } = await supabase
    .from('players')
    .select('id')
    .eq('id', user.id)
    .eq('room_id', room.id)
    .single();

  if (existingPlayer) {
    return NextResponse.json({ success: true, message: 'Already joined' });
  }

  // Count players to determine if this is the first one
  const { count } = await supabase
    .from('players')
    .select('*', { count: 'exact', head: true })
    .eq('room_id', room.id);

  // Insert player
  const { error: insertError } = await supabase
    .from('players')
    .insert({
      id: user.id,
      room_id: room.id,
      display_name: displayName.trim(),
      seat_order: count !== null ? count + 1 : 1
    });

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  // If first player, set them as host using the admin client because only the host can update the room by RLS
  if (!room.host_id || count === 0) {
    const { createAdminClient } = await import('@/utils/supabase/admin');
    const adminSupabase = createAdminClient();
    await adminSupabase
      .from('rooms')
      .update({ host_id: user.id })
      .eq('id', room.id);
  }

  return NextResponse.json({ success: true });
}
