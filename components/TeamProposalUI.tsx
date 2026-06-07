"use client";

import { useState, useEffect } from 'react';
import { getQuestSize } from '@/lib/game';
import { createClient } from '@/utils/supabase/client';
import { Crown, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function TeamProposalUI({ room, quest, players, currentPlayer }: any) {
  const isLeader = room.current_leader_id === currentPlayer.id;
  const requiredCount = getQuestSize(players.length, room.current_quest);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [proposing, setProposing] = useState(false);
  const { t } = useLanguage();
  const supabase = createClient();

  useEffect(() => {
    const interval = setInterval(async () => {
      const { data: updatedQuest } = await supabase
        .from('quests')
        .select('*')
        .eq('id', quest.id)
        .single();
      
      if (updatedQuest && updatedQuest.status !== 'pending') {
        window.location.reload();
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [quest.id, supabase]);

  const toggleSelect = (id: string) => {
    if (!isLeader || proposing) return;
    if (selected.includes(id)) {
      setSelected(selected.filter(x => x !== id));
    } else {
      if (selected.length < requiredCount) setSelected([...selected, id]);
    }
  };

  const proposeTeam = async () => {
    if (selected.length !== requiredCount || proposing) return;
    
    try {
      setProposing(true);
      const res = await fetch("/api/game/propose-team", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: room.id, selectedPlayerIds: selected })
      });
      
      if (!res.ok) {
        const data = await res.json();
        alert("Failed to propose team: " + (data.error || "Unknown error"));
        setProposing(false);
      }
    } catch (err) {
      alert("Failed to propose team. Please try again.");
      setProposing(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto py-12 space-y-8"
    >
      <div className="text-center">
        <h2 className="text-4xl font-black uppercase tracking-widest text-neutral-200">{t.quest} {room.current_quest}</h2>
        <div className="mt-4 flex items-center justify-center gap-2 text-neutral-400 font-medium tracking-widest cursor-default">
          {t.rejectionTrack} 
          <div className="flex gap-1 ml-2">
            {[1, 2, 3, 4, 5].map(step => (
              <div key={step} className={cn(
                "w-6 h-6 rounded-full border-2",
                room.rejection_count >= step ? "bg-red-600 border-red-500" : "bg-neutral-800 border-neutral-700",
                step === 5 && "border-dashed border-red-900 rounded!"
              )} />
            ))}
          </div>
        </div>
      </div>

      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 text-center shadow-xl">
         {isLeader ? (
            <p className="text-xl text-neutral-200 font-bold max-w-lg mx-auto">
              {t.youAreLeader} <br/> <span className="text-red-500">{t.selectPlayers.replace('{count}', requiredCount.toString())}</span>
            </p>
         ) : (
            <p className="text-xl text-neutral-400">
              {t.waitingForLeader.replace('{name}', players.find((p:any) => p.id === room.current_leader_id)?.display_name).replace('{count}', requiredCount.toString())}
            </p>
         )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {players.map((p: any) => {
          const isSelected = selected.includes(p.id);
          return (
            <motion.div 
               whileHover={isLeader && !proposing ? { scale: 1.05 } : {}}
               whileTap={isLeader && !proposing ? { scale: 0.95 } : {}}
               key={p.id}
               onClick={() => toggleSelect(p.id)}
               className={cn(
                 "p-6 rounded-2xl border flex flex-col items-center justify-center gap-3 transition-all",
                 isLeader && !proposing && "cursor-pointer hover:border-red-500 hover:bg-neutral-800",
                 !isLeader && "opacity-80",
                 proposing && "opacity-80",
                 isSelected ? "bg-red-900/40 border-red-500 shadow-[0_0_20px_rgba(220,38,38,0.4)]" : "bg-neutral-950 border-neutral-800"
               )}
            >
               <span className="font-bold text-xl drop-shadow-md">{p.display_name}</span>
               {p.id === room.current_leader_id && <Crown className="w-5 h-5 text-yellow-500 drop-shadow-[0_0_5px_rgba(234,179,8,0.8)]" />}
               {isSelected && <span className="text-xs uppercase font-bold tracking-widest text-red-400 mt-2 border border-red-500/30 bg-red-500/10 px-2 py-1 rounded">{t.selected}</span>}
            </motion.div>
          )
        })}
      </div>

      {isLeader && (
        <button
          onClick={proposeTeam}
          disabled={selected.length !== requiredCount || proposing}
          className="w-full py-5 bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:bg-neutral-800 text-white font-black text-2xl tracking-widest uppercase rounded-2xl transition-all shadow-xl flex items-center justify-center gap-3"
        >
          {proposing && <Loader2 className="w-6 h-6 animate-spin" />}
          {proposing ? "Proposing..." : `${t.proposeTeam} (${selected.length}/${requiredCount})`}
        </button>
      )}
    </motion.div>
  );
}
