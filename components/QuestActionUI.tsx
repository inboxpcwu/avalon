"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Loader2, CheckCircle2, ShieldAlert, Skull, Flag } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function QuestActionUI({ room, quest, players, currentPlayer }: any) {
  const [onTeam, setOnTeam] = useState(false);
  const [secret, setSecret] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [myCard, setMyCard] = useState<string | null>(null);
  const [optimisticCard, setOptimisticCard] = useState<string | null>(null);
  const supabase = createClient();
  const { t } = useLanguage();

  useEffect(() => {
    async function load() {
      // Get my secret
      const { data: s } = await supabase.from('player_secrets').select('*').eq('player_id', currentPlayer.id).single();
      setSecret(s);

      // Am I on the team?
      const { data: proposal } = await supabase.from('quest_proposals').select('id').eq('quest_id', quest.id).eq('status', 'approved').single();
      if (proposal) {
        const { data: member } = await supabase.from('proposal_members').select('*').eq('proposal_id', proposal.id).eq('player_id', currentPlayer.id).single();
        setOnTeam(!!member);
      }
      setLoading(false);
      
    }
    load();
  }, [quest.id, currentPlayer.id, supabase]);

  // Poll for quest result updates every 2 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      const { data: updatedQuest } = await supabase
        .from('quests')
        .select('*')
        .eq('id', quest.id)
        .single();
      
      if (updatedQuest && updatedQuest.result_revealed) {
        window.location.reload();
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [quest.id, supabase]);
  
  if (loading || !secret) {
     return <div className="text-center p-20"><Loader2 className="w-10 h-10 animate-spin mx-auto text-red-500" /></div>;
  }

  const submitCard = async (card: string) => {
    if (submitting || myCard || optimisticCard) return;
    if (secret.allegiance === 'good' && card === 'fail') {
      alert("Good players cannot play FAIL cards!");
      return;
    }

    try {
      setSubmitting(true);
      setOptimisticCard(card);
      
      const res = await fetch("/api/game/submit-card", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: room.id, card })
      });
      
      if (res.ok) {
        setMyCard(card);
        setOptimisticCard(null);
      } else {
        setOptimisticCard(null);
        const data = await res.json();
        alert("Failed to submit card: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      setOptimisticCard(null);
      alert("Failed to submit card!");
    } finally {
      setSubmitting(false);
    }
  };

  const isSuccess = quest.status === 'success';
  const isFailed = quest.status === 'fail';
  const requiresTwo = quest.required_fails > 1;
  const displayCard = optimisticCard || myCard;

  if (quest.result_revealed) {
    return (
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="max-w-2xl mx-auto py-20 space-y-12 text-center">
         <h2 className="text-4xl font-black uppercase text-neutral-200 tracking-widest">{t.questResult}</h2>
         
         <div className="flex flex-col items-center justify-center p-12 bg-neutral-900 border border-neutral-800 rounded-3xl shadow-xl space-y-6">
           {isSuccess ? (
              <Flag className="w-24 h-24 text-blue-500 drop-shadow-[0_0_20px_rgba(59,130,246,0.6)]" />
           ) : (
              <Skull className="w-24 h-24 text-red-500 drop-shadow-[0_0_20px_rgba(220,38,38,0.6)]" />
           )}
           <h3 className={cn("text-5xl font-black uppercase", isSuccess ? "text-blue-500" : "text-red-500")}>
             {isSuccess ? t.questSucceeded : t.questFailed}
           </h3>
           <div className="text-xl font-bold text-neutral-400">
             {t.failsEncountered} <span className="text-white text-3xl ml-2">{quest.fail_count}</span>
           </div>
           {requiresTwo && <div className="text-sm font-semibold text-yellow-500 bg-yellow-500/10 px-3 py-1 rounded">Required 2 fails</div>}
         </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto py-20 space-y-12 text-center">
      <h2 className="text-4xl font-black uppercase text-neutral-200 tracking-widest">{t.questInProgress.replace('{quest}', quest.quest_number)}</h2>
      
      {!onTeam ? (
        <div className="bg-neutral-900/50 p-12 rounded-3xl border border-neutral-800 text-neutral-400 font-medium text-xl shadow-inner">
          {t.notOnTeam}
        </div>
      ) : (
        <div className="space-y-8">
          <p className="text-xl text-neutral-300 font-bold bg-neutral-900/60 p-6 rounded-2xl border border-neutral-800">
            {(() => {
                const localizedRole = ({
                  'Merlin': t.roleMerlin,
                  'Percival': t.rolePercival,
                  'Morgana': t.roleMorgana,
                  'Assassin': t.roleAssassin,
                  'Mordred': t.roleMordred,
                  'Loyal Servant': t.roleLoyalServant,
                  'Minion of Mordred': t.roleMinion
                } as any)[secret.role] || secret.role;
                return t.onTeamInstructions.replace('{role}', localizedRole);
            })()}
          </p>

          <div className="grid grid-cols-2 gap-6">
            <button
              onClick={() => submitCard('success')}
              disabled={!!displayCard || submitting}
              className={cn(
                "p-10 rounded-3xl flex flex-col items-center gap-4 font-black transition-all shadow-2xl",
                displayCard === 'success' ? "bg-blue-600 text-white border-blue-400 border-[6px]" : "bg-blue-950/20 text-blue-300 hover:bg-blue-900/40 border border-blue-900/50",
                (displayCard && displayCard !== 'success') && "opacity-30 scale-95"
              )}
            >
              {submitting && displayCard === 'success' ? <Loader2 className="w-12 h-12 animate-spin" /> : <CheckCircle2 className="w-16 h-16 drop-shadow-md" />}
              <span className="text-2xl uppercase tracking-widest">{t.success}</span>
            </button>

            <button
              onClick={() => submitCard('fail')}
              disabled={!!displayCard || submitting || secret.allegiance === 'good'}
              className={cn(
                "p-10 rounded-3xl flex flex-col items-center gap-4 font-black transition-all shadow-2xl",
                displayCard === 'fail' ? "bg-red-600 text-white border-red-400 border-[6px]" : "bg-red-950/20 text-red-300 hover:bg-red-900/40 border border-red-900/50",
                (displayCard && displayCard !== 'fail') && "opacity-30 scale-95",
                secret.allegiance === 'good' && "grayscale opacity-50 cursor-not-allowed"
              )}
              title={secret.allegiance === 'good' ? "Good players cannot play fails." : ""}
            >
              {submitting && displayCard === 'fail' ? <Loader2 className="w-12 h-12 animate-spin" /> : <ShieldAlert className="w-16 h-16 drop-shadow-md" />}
              <span className="text-2xl uppercase tracking-widest">{t.fail}</span>
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
