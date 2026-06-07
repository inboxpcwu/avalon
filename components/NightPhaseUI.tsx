"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function NightPhaseUI({ initialRoom, currentPlayer }: { initialRoom: any; currentPlayer: any }) {
  const [room, setRoom] = useState(initialRoom);
  const [secret, setSecret] = useState<any>(null);
  const [allPlayers, setAllPlayers] = useState<any[]>([]);
  const [visiblePlayers, setVisiblePlayers] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();
  const { t } = useLanguage();
  
  const isHost = currentPlayer.id === room.host_id;

  useEffect(() => {
    async function load() {
      const { data: mySecret } = await supabase.from("player_secrets").select("*").eq("player_id", currentPlayer.id).single();
      setSecret(mySecret);
      
      const { data: p } = await supabase.from("players").select("*").eq("room_id", room.id).order('seat_order', { ascending: true });
      if (p) setAllPlayers(p);

      const res = await fetch("/api/game/vision", { method: "POST", body: JSON.stringify({ roomId: room.id }), headers: { "Content-Type": "application/json" }});
      if (res.ok) {
        const { vision } = await res.json();
        setVisiblePlayers(vision || []);
      }
      setLoading(false);
    }
    load();
  }, [currentPlayer.id, room.id, supabase]);

  useEffect(() => {
    if (!isHost) return;
    const stepDuration = 6000; 
    if (room.night_step >= 1 && room.night_step < 9) {
      const timer = setTimeout(() => {
        fetch("/api/game/advance-night", { 
          method: "POST", 
          body: JSON.stringify({ roomId: room.id }),
          headers: { "Content-Type": "application/json" }
        });
      }, stepDuration);
      return () => clearTimeout(timer);
    }
  }, [isHost, room.night_step, room.id]);

  // Poll for room updates every 2 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      const { data: updatedRoom } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', room.id)
        .single();
      
      if (updatedRoom) {
        setRoom(updatedRoom);
        if (updatedRoom.status === 'active') {
          window.location.reload();
        }
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [room.id, supabase]);

  useEffect(() => {
    const sub = supabase.channel('night_room')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` }, (payload) => {
        setRoom(payload.new);
        if (payload.new.status === 'active') {
          window.location.reload();
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [room.id, supabase]);

  if (loading || !secret) {
    return <div className="min-h-screen flex items-center justify-center bg-black"><Loader2 className="w-10 h-10 animate-spin text-red-500" /></div>;
  }

  const getPrompt = () => {
    switch (room.night_step) {
      case 1: return t.nightPrompt1;
      case 2: return t.nightPrompt2;
      case 3: return t.nightPrompt3;
      case 4: return t.nightPrompt4;
      case 5: return t.nightPrompt5;
      case 6: return t.nightPrompt6;
      case 7: return t.nightPrompt7;
      case 8: return t.nightPrompt8;
      default: return t.nightPromptNull;
    }
  };

  const isEyesOpen = 
    (room.night_step === 2 && secret.allegiance === 'evil') ||
    (room.night_step === 4 && secret.role === 'Merlin') ||
    (room.night_step === 6 && secret.role === 'Percival') ||
    room.night_step === 8;

  const visibleNames = allPlayers.filter(p => visiblePlayers.includes(p.id)).map(p => p.display_name).join(', ');

  const localizedRole = ({
    'Merlin': t.roleMerlin,
    'Percival': t.rolePercival,
    'Morgana': t.roleMorgana,
    'Assassin': t.roleAssassin,
    'Mordred': t.roleMordred,
    'Loyal Servant': t.roleLoyalServant,
    'Minion of Mordred': t.roleMinion
  } as any)[secret.role] || secret.role;

  return (
    <AnimatePresence mode="wait">
      <motion.div 
        key={room.night_step}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 1.05 }}
        className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-8 text-center"
      >
        <div className="absolute top-8 text-neutral-500 font-mono tracking-widest text-sm uppercase">
          {t.nightPhaseTitle} - {t.step} {room.night_step}/8
        </div>
        
        <div className="max-w-3xl space-y-12">
          {!isEyesOpen ? (
             <EyeOff className="w-24 h-24 mx-auto text-neutral-800 animate-pulse" />
          ) : (
             <Eye className="w-24 h-24 mx-auto text-red-600 animate-pulse drop-shadow-[0_0_20px_rgba(220,38,38,0.5)]" />
          )}

          <h2 className="text-4xl md:text-5xl font-black uppercase tracking-tight leading-tight text-neutral-200 min-h-32">
            {getPrompt()}
          </h2>

          <div className="mt-16 bg-neutral-900/40 border border-neutral-800 rounded-2xl p-6 md:p-8 max-w-sm mx-auto shadow-2xl">
            <h3 className="text-xs font-bold text-neutral-500 tracking-widest uppercase mb-4">{t.yourSecretIdentity}</h3>
            <span className={cn(
              "text-3xl font-black drop-shadow-md",
              secret.allegiance === 'evil' ? "text-red-500" : "text-blue-500"
            )}>
              {localizedRole}
            </span>
            
            {isEyesOpen && room.night_step !== 8 && visibleNames.length > 0 && (
              <div className="mt-6 pt-6 border-t border-neutral-800 text-lg text-red-400 font-medium">
                {t.youSee} <span className="font-bold text-red-300 block mt-2 text-2xl">{visibleNames}</span>
              </div>
            )}
            {isEyesOpen && room.night_step !== 8 && visibleNames.length === 0 && (secret.role === 'Merlin' || secret.role === 'Percival' || secret.allegiance === 'evil') && (
              <div className="mt-6 pt-6 border-t border-neutral-800 text-lg text-neutral-500 font-medium">
                {t.youSeeNobody}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
