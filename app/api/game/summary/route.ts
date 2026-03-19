import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const roomId = searchParams.get('roomId');
  if (!roomId) return NextResponse.json({ error: 'Missing roomId' }, { status: 400 });

  const adminSupabase = createAdminClient();
  const { data: room } = await adminSupabase.from('rooms').select('*').eq('id', roomId).single();
  if (!room || room.status !== 'finished') return NextResponse.json({ error: 'Game not finished' }, { status: 400 });

  const { data: players } = await adminSupabase.from('players').select('*').eq('room_id', roomId);
  const { data: secrets } = await adminSupabase.from('player_secrets').select('*').in('player_id', players!.map((p: any) => p.id));
  
  const results = players!.map((p: any) => ({
    ...p,
    secret: secrets?.find((s: any) => s.player_id === p.id)
  }));

  return NextResponse.json({ players: results, room });
}
