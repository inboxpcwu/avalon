"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Loader2 } from "lucide-react";
import NightPhaseUI from "@/components/NightPhaseUI";
import ActiveGameUI from "@/components/ActiveGameUI";
import JoinForm from "@/components/JoinForm";
import LobbyUI from "@/components/LobbyUI";
import AssassinationUI from "@/components/AssassinationUI";
import EndgameUI from "@/components/EndgameUI";

export default function RoomClient({ initialRoom }: { initialRoom: any }) {
  const [session, setSession] = useState<any>(null);
  const [player, setPlayer] = useState<any>(null);
  const [room, setRoom] = useState<any>(initialRoom);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function init() {
      // 1. Ensure user has anon session
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      let activeSession = currentSession;
      if (!activeSession) {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error) {
          console.error("Auth error:", error);
          alert("Authentication failed: " + error.message + "\n\nPlease ensure 'Anonymous Sign-ins' is enabled in your Supabase project settings under Authentication -> Providers.");
        }
        activeSession = data.session;
      }
      setSession(activeSession);

      if (activeSession?.user) {
        // 2. Check if player exists
        const { data: p } = await supabase
          .from("players")
          .select("*")
          .eq("id", activeSession.user.id)
          .eq("room_id", initialRoom.id)
          .single();
        
        setPlayer(p || null);
      }
      setLoading(false);
    }
    init();
  }, [initialRoom.id, supabase]);

  // Poll for room and player updates every 2 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      // Fetch updated room data
      const { data: updatedRoom } = await supabase
        .from("rooms")
        .select("*")
        .eq("id", initialRoom.id)
        .single();
      
      if (updatedRoom) {
        setRoom(updatedRoom);
        // If room status changed from lobby, let the component re-render to show appropriate UI
        if (updatedRoom.status !== initialRoom.status && updatedRoom.status !== 'lobby') {
          window.location.reload();
        }
      }

      // Fetch updated player data if player exists
      if (player) {
        const { data: updatedPlayer } = await supabase
          .from("players")
          .select("*")
          .eq("id", player.id)
          .single();
        
        if (updatedPlayer) {
          setPlayer(updatedPlayer);
        }
      }
    }, 2000); // Poll every 2 seconds

    return () => clearInterval(interval);
  }, [player, initialRoom.id, supabase]);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center pt-20">
        <Loader2 className="w-12 h-12 animate-spin text-red-500/80" />
        <p className="mt-4 text-neutral-500 animate-pulse">Loading Room Data...</p>
      </div>
    );
  }

  if (!player) {
    return <JoinForm room={room} />;
  }

  if (room.status === 'lobby') {
    return <LobbyUI initialRoom={room} currentPlayer={player} />;
  }
  
  if (room.status === 'night_phase') {
    return <NightPhaseUI initialRoom={room} currentPlayer={player} />;
  }
  
  if (room.status === 'assassination') {
    return <AssassinationUI initialRoom={room} currentPlayer={player} />;
  }

  if (room.status === 'finished') {
    return <EndgameUI initialRoom={room} currentPlayer={player} />;
  }

  return <ActiveGameUI initialRoom={room} currentPlayer={player} />;
}
