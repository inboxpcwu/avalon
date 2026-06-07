"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Loader2 } from "lucide-react";
import TeamProposalUI from "@/components/TeamProposalUI";
import VotingUI from "@/components/VotingUI";
import QuestActionUI from "@/components/QuestActionUI";

export default function ActiveGameUI({ initialRoom, currentPlayer }: { initialRoom: any; currentPlayer: any }) {
  const [room, setRoom] = useState(initialRoom);
  const [players, setPlayers] = useState<any[]>([]);
  const [quest, setQuest] = useState<any>(null);
  const [secret, setSecret] = useState<any>(null);
  const supabase = createClient();
  
  useEffect(() => {
    async function load() {
      const { data: s } = await supabase.from('player_secrets').select('*').eq('player_id', currentPlayer.id).single();
      setSecret(s);
      
      const { data: p } = await supabase.from('players').select('*').eq('room_id', room.id).order('seat_order', { ascending: true });
      if (p) setPlayers(p);
      
      const { data: q } = await supabase.from('quests')
        .select('*')
        .eq('room_id', room.id)
        .eq('quest_number', room.current_quest)
        .single();
      if (q) setQuest(q);
    }
    load();
  }, [room.id, room.current_quest, currentPlayer.id, supabase]);

  // Poll for updates every 2 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      const { data: updatedRoom } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', initialRoom.id)
        .single();
      
      if (updatedRoom) {
        setRoom(updatedRoom);
      }

      const { data: updatedPlayers } = await supabase
        .from('players')
        .select('*')
        .eq('room_id', initialRoom.id)
        .order('seat_order', { ascending: true });
      
      if (updatedPlayers) {
        setPlayers(updatedPlayers);
      }

      const { data: updatedQuest } = await supabase
        .from('quests')
        .select('*')
        .eq('room_id', initialRoom.id)
        .eq('quest_number', room.current_quest)
        .single();
      
      if (updatedQuest) {
        setQuest(updatedQuest);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [room.current_quest, initialRoom.id, supabase]);

  useEffect(() => {
    const roomSub = supabase.channel('active_room')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` }, (payload) => {
        setRoom(payload.new);
      })
      .subscribe();
      
    const questSub = supabase.channel('active_quest')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'quests', filter: `room_id=eq.${room.id}` }, (payload) => {
        if (payload.new.quest_number === room.current_quest) {
          setQuest(payload.new);
        }
      })
      .subscribe();
      
    return () => { supabase.removeChannel(roomSub); supabase.removeChannel(questSub); };
  }, [room.id, room.current_quest, supabase]);

  if (!quest || !secret) {
    return <div className="min-h-[80vh] flex items-center justify-center bg-black"><Loader2 className="w-10 h-10 animate-spin text-red-500" /></div>;
  }

  return (
    <div className="min-h-[80vh] bg-black text-white p-4">
      {quest.status === 'pending' && <TeamProposalUI room={room} quest={quest} players={players} currentPlayer={currentPlayer} />}
      {quest.status === 'voting' && <VotingUI room={room} quest={quest} players={players} currentPlayer={currentPlayer} />}
      {(quest.status === 'on_quest' || quest.result_revealed) && <QuestActionUI room={room} quest={quest} players={players} currentPlayer={currentPlayer} />}
    </div>
  );
}
