"use client";
import { useEffect, useState } from "react";
import { Loader2, Trophy, Skull } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function EndgameUI({ initialRoom, currentPlayer }: any) {
  const [data, setData] = useState<any>(null);
  const { t } = useLanguage();

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/game/summary?roomId=${initialRoom.id}`);
      if (res.ok) setData(await res.json());
    }
    load();
  }, [initialRoom.id]);

  if (!data) return <div className="min-h-[80vh] flex items-center justify-center bg-black"><Loader2 className="animate-spin text-red-500 w-12 h-12" /></div>;

  const { room, players } = data;
  const goodWon = room.good_wins >= 3; 

  return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="min-h-screen bg-black text-white p-8 space-y-16">
      <div className="text-center space-y-6 pt-10">
        {goodWon ? <Trophy className="w-32 h-32 mx-auto text-blue-500 drop-shadow-[0_0_30px_rgba(59,130,246,0.6)]" /> : <Skull className="w-32 h-32 mx-auto text-red-600 drop-shadow-[0_0_50px_rgba(220,38,38,1)]" />}
        <h1 className={cn("text-7xl font-black uppercase tracking-widest", goodWon ? "text-blue-500" : "text-red-600")}>
          {goodWon ? t.goodTriumphs : t.evilPrevails}
        </h1>
        <p className="text-3xl text-neutral-400 font-bold">{t.identitiesRevealed}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">
        {players.map((p: any) => {
          const isEvil = p.secret.allegiance === 'evil';
          const localizedRole = ({
            'Merlin': t.roleMerlin,
            'Percival': t.rolePercival,
            'Morgana': t.roleMorgana,
            'Assassin': t.roleAssassin,
            'Mordred': t.roleMordred,
            'Loyal Servant': t.roleLoyalServant,
            'Minion of Mordred': t.roleMinion
          } as any)[p.secret.role] || p.secret.role;

          return (
            <motion.div 
              whileHover={{ scale: 1.02 }}
              key={p.id} 
              className={cn(
              "p-8 rounded-3xl border-2 flex flex-col items-center gap-4 transition-all shadow-2xl",
              isEvil ? "bg-red-950/20 border-red-900/50 shadow-[0_0_20px_rgba(220,38,38,0.2)]" : "bg-blue-950/20 border-blue-900/50 shadow-[0_0_20px_rgba(59,130,246,0.2)]",
              p.id === currentPlayer.id && "ring-4 ring-white"
            )}>
              <span className="text-4xl font-black text-neutral-100">{p.display_name}</span>
              <span className={cn("text-2xl font-bold px-4 py-2 rounded-xl uppercase tracking-widest mt-2", isEvil ? "text-red-300 bg-red-900/60" : "text-blue-300 bg-blue-900/60")}>
                {localizedRole}
              </span>
            </motion.div>
          );
        })}
      </div>
      
      <div className="text-center pt-20">
         <button onClick={() => window.location.href = '/'} className="px-8 py-4 bg-neutral-800 hover:bg-neutral-700 text-white rounded-xl font-bold text-xl uppercase tracking-widest shadow-xl transition-all">
           {t.returnToMenu}
         </button>
      </div>
    </motion.div>
  );
}
