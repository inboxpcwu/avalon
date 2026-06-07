"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Loader2, Check, X } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function VotingUI({ room, quest, players, currentPlayer }: any) {
  const [proposal, setProposal] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [votes, setVotes] = useState<any[]>([]);
  const [myVote, setMyVote] = useState<string | null>(null);
  const [optimisticVote, setOptimisticVote] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const supabase = createClient();
  const { t } = useLanguage();

  useEffect(() => {
    async function load() {
      // Fetch latest proposal
      const { data: prop } = await supabase.from('quest_proposals')
        .select('*').eq('quest_id', quest.id).eq('proposal_number', room.rejection_count + 1).single();
      if (prop) {
        setProposal(prop);
        const { data: m } = await supabase.from('proposal_members').select('*').eq('proposal_id', prop.id);
        if (m) setMembers(m.map(x => x.player_id));
        
        // Fetch votes (anonymous until revealed via Realtime)
        const { data: v } = await supabase.from('votes').select('*').eq('proposal_id', prop.id);
        if (v) {
           setVotes(v);
           const mv = v.find(x => x.player_id === currentPlayer.id);
           if (mv) setMyVote(mv.vote);
        }
      }
      setLoading(false);
    }
    load();
  }, [quest.id, room.rejection_count, currentPlayer.id, supabase]);

  useEffect(() => {
    if (!proposal) return;
    const sub = supabase.channel('votes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'votes', filter: `proposal_id=eq.${proposal.id}` }, () => {
        // Refetch votes entirely
        supabase.from('votes').select('*').eq('proposal_id', proposal.id).then(({ data }) => {
          if (data) {
             setVotes(data);
             const mv = data.find(x => x.player_id === currentPlayer.id);
             if (mv) {
               setMyVote(mv.vote);
               setOptimisticVote(null);
             }
          }
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [proposal?.id, currentPlayer.id, supabase]);

  // Poll for vote updates every 2 seconds
  useEffect(() => {
    if (!proposal) return;
    
    const interval = setInterval(async () => {
      const { data: v } = await supabase.from('votes').select('*').eq('proposal_id', proposal.id);
      if (v) {
        setVotes(v);
        const mv = v.find(x => x.player_id === currentPlayer.id);
        if (mv) {
          setMyVote(mv.vote);
          setOptimisticVote(null);
        }
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [proposal?.id, currentPlayer.id, supabase]);

  const submitVote = async (voteType: string) => {
    if (myVote || optimisticVote || voting) return;
    
    try {
      setVoting(true);
      setOptimisticVote(voteType);
      
      const res = await fetch('/api/game/submit-vote', {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: room.id, vote: voteType })
      });
      
      if (!res.ok) {
        setOptimisticVote(null);
        const data = await res.json();
        alert("Failed to submit vote: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      setOptimisticVote(null);
      alert("Failed to submit vote. Please try again.");
    } finally {
      setVoting(false);
    }
  };

  if (loading || !proposal) return <div className="text-center py-20"><Loader2 className="animate-spin text-red-500 mx-auto w-10 h-10" /></div>;

  const leader = players.find((p:any) => p.id === proposal.leader_id);
  const displayVote = optimisticVote || myVote;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl mx-auto py-12 space-y-8">
      <div className="text-center">
        <h2 className="text-4xl font-black uppercase text-neutral-200 tracking-widest">{t.votingTitle.replace('{quest}', room.current_quest)}</h2>
        <p className="text-neutral-400 mt-3 text-xl">{t.proposedBy.replace('{name}', leader?.display_name || '')}</p>
      </div>

      <div className="flex flex-wrap justify-center gap-4 py-8">
         {members.map(pid => {
           const p = players.find((x:any) => x.id === pid);
           return (
             <div key={pid} className="px-6 py-4 bg-red-900/40 border border-red-500 rounded-xl shadow-[0_0_20px_rgba(220,38,38,0.3)] font-black text-2xl">
               {p?.display_name}
             </div>
           );
         })}
      </div>

      <div className="grid grid-cols-2 gap-6 max-w-lg mx-auto">
        <button
          onClick={() => submitVote('approve')}
          disabled={!!displayVote || voting || quest.votes_revealed}
          className={cn(
            "p-8 rounded-2xl flex flex-col items-center gap-4 font-black text-2xl uppercase transition-all shadow-2xl",
            displayVote === 'approve' ? "bg-blue-600 border-blue-400 border-4" : "bg-neutral-900 hover:bg-neutral-800 border-2 border-neutral-700",
            (displayVote && displayVote !== 'approve') && "opacity-30 scale-95"
          )}
        >
          {voting && displayVote === 'approve' ? <Loader2 className="w-8 h-8 animate-spin" /> : <Check className="w-12 h-12" />}
          {t.approve}
        </button>
        <button
          onClick={() => submitVote('reject')}
          disabled={!!displayVote || voting || quest.votes_revealed}
          className={cn(
            "p-8 rounded-2xl flex flex-col items-center gap-4 font-black text-2xl uppercase transition-all shadow-2xl",
            displayVote === 'reject' ? "bg-red-600 border-red-400 border-4" : "bg-neutral-900 hover:bg-neutral-800 border-2 border-neutral-700",
            (displayVote && displayVote !== 'reject') && "opacity-30 scale-95"
          )}
        >
          {voting && displayVote === 'reject' ? <Loader2 className="w-8 h-8 animate-spin" /> : <X className="w-12 h-12" />}
          {t.reject}
        </button>
      </div>
      
      {quest.votes_revealed ? (
         <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center pt-10 border-t border-neutral-800 space-y-6 mt-10">
           <h3 className="text-3xl font-black uppercase tracking-widest text-neutral-300">{t.votingResults}</h3>
           <div className="flex flex-wrap justify-center gap-4">
             {players.map((p:any) => {
               const v = votes.find(x => x.player_id === p.id);
               if (!v) return null;
               const approved = v.vote === 'approve';
               return (
                 <div key={p.id} className={cn(
                   "px-5 py-3 rounded-xl border-2 font-black text-lg flex items-center gap-3",
                   approved ? "bg-blue-900/30 border-blue-500 text-blue-100" : "bg-red-900/30 border-red-500 text-red-100"
                 )}>
                    {approved ? <Check className="w-5 h-5" /> : <X className="w-5 h-5" />}
                    {p.display_name}
                 </div>
               )
             })}
           </div>
         </motion.div>
      ) : (
         <div className="text-center pt-8 border-t border-neutral-800 text-neutral-400 font-medium text-lg">
            {t.waitingForVotes} ({votes.length}/{players.length})
         </div>
      )}
    </motion.div>
  );
}
