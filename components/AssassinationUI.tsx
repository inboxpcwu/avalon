"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Loader2, Crosshair, MapPin } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function AssassinationUI({ initialRoom, currentPlayer }: any) {
  const [room, setRoom] = useState(initialRoom);
  const [players, setPlayers] = useState<any[]>([]);
  const [secret, setSecret] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const supabase = createClient();
  const { t } = useLanguage();

  useEffect(() => {
    async function load() {
      const { data: s } = await supabase.from('player_secrets').select('*').eq('player_id', currentPlayer.id).single();
      setSecret(s);
      const { data: p } = await supabase.from('players').select('*').eq('room_id', room.id).order('seat_order', { ascending: true });
      if (p) setPlayers(p.filter(x => x.id !== currentPlayer.id)); // Assassin cannot shoot themselves
      setLoading(false);
    }
    load();
  }, [currentPlayer.id, room.id, supabase]);

  // Poll for assassination completion every 2 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      const { data: updatedRoom } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', room.id)
        .single();
      
      if (updatedRoom && updatedRoom.status === 'finished') {
        window.location.reload();
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [room.id, supabase]);

  useEffect(() => {
    const sub = supabase.channel('assassination')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` }, (payload) => {
        if (payload.new.status === 'finished') {
          window.location.reload();
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [room.id, supabase]);

  const assassinate = async () => {
    if (!target || submitting) return;
    
    try {
      setSubmitting(true);
      const res = await fetch("/api/game/assassinate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: room.id, targetId: target })
      });
      
      if (!res.ok) {
        const data = await res.json();
        alert("Failed to assassinate: " + (data.error || "Unknown error"));
        setSubmitting(false);
      }
    } catch (err) {
      alert("Failed to assassinate. Please try again.");
      setSubmitting(false);
    }
  };

  if (loading || !secret) return <div className="min-h-[80vh] flex items-center justify-center bg-black"><Loader2 className="animate-spin text-red-500 w-10 h-10" /></div>;

  const isAssassin = secret.role === 'Assassin';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-[80vh] bg-black text-white py-20 px-4 text-center space-y-12">
      <div className="space-y-4">
        <Crosshair className="w-24 h-24 mx-auto text-red-600 drop-shadow-[0_0_20px_rgba(220,38,38,0.8)] animate-pulse" />
        <h2 className="text-5xl font-black uppercase text-red-500 tracking-widest">{t.assassinationPhase}</h2>
        <p className="text-xl text-neutral-400 font-medium">{t.assassinationDesc}</p>
      </div>

      {!isAssassin ? (
         <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-10 max-w-2xl mx-auto shadow-2xl">
           <h3 className="text-2xl font-bold text-neutral-300">{t.assassinMakingMove}</h3>
           <p className="text-neutral-500 mt-4 text-lg">{t.assassinPray}</p>
         </div>
      ) : (
         <div className="max-w-4xl mx-auto space-y-8 bg-neutral-950 p-8 rounded-3xl border border-red-900/50 shadow-[0_0_50px_rgba(220,38,38,0.1)]">
           <h3 className="text-3xl font-black text-red-100 uppercase tracking-wider">{t.chooseTarget}</h3>
           <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
             {players.map((p: any) => (
                <div 
                  key={p.id}
                  onClick={() => setTarget(p.id)}
                  className={cn(
                    "p-6 rounded-2xl border-2 transition-all cursor-pointer flex flex-col items-center justify-center gap-3",
                    target === p.id ? "bg-red-900/40 border-red-500 shadow-[0_0_20px_rgba(220,38,38,0.5)] scale-105" : "bg-neutral-900 border-neutral-800 hover:border-red-900",
                    submitting && "opacity-70 cursor-not-allowed"
                  )}
                >
                  <MapPin className={cn("w-8 h-8", target === p.id ? "text-red-500" : "text-neutral-600")} />
                  <span className="font-bold text-2xl drop-shadow-md text-neutral-200">{p.display_name}</span>
                </div>
             ))}
           </div>
           
           <button
             onClick={assassinate}
             disabled={!target || submitting}
             className="w-full mt-10 py-5 bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:bg-neutral-800 text-white font-black text-2xl uppercase tracking-widest rounded-2xl flex items-center justify-center gap-3 transition-all"
           >
             {submitting && <Loader2 className="w-6 h-6 animate-spin" />}
             {submitting ? "Assassinating..." : t.assassinate}
           </button>
         </div>
      )}
    </motion.div>
  );
}