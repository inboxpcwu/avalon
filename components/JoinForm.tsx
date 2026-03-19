"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { Loader2, Users } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function JoinForm({ room }: { room: any }) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const { t } = useLanguage();

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    
    setLoading(true);
    const res = await fetch("/api/room/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: room.code, displayName: name })
    });

    if (res.ok) {
      window.location.reload(); 
    } else {
      setLoading(false);
      alert("Failed to join room.");
    }
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4 relative pt-20">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-neutral-900/50 backdrop-blur-xl p-8 rounded-3xl border border-neutral-800/50 shadow-2xl space-y-8"
      >
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-black uppercase text-neutral-100">{t.enterNameTitle}</h2>
          <p className="text-neutral-400">{t.enterNameSubtitle}</p>
        </div>

        <form onSubmit={handleJoin} className="space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-neutral-400 uppercase tracking-wider ml-1">
              {t.displayNameLabel}
            </label>
            <input
              type="text"
              required
              maxLength={16}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.displayNamePlaceholder}
              className="w-full bg-neutral-950/50 border border-neutral-800 rounded-xl px-5 py-4 text-xl font-medium text-neutral-100 placeholder:text-neutral-700 outline-none focus:ring-2 focus:ring-red-500/50 transition-all"
              disabled={loading}
            />
          </div>
          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="w-full flex items-center justify-center gap-3 bg-red-900/40 border border-red-800/50 text-red-100 px-6 py-4 rounded-xl font-bold text-lg transition-all hover:bg-red-800/60 shadow-[0_0_20px_-5px_rgba(220,38,38,0.3)] disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Users className="w-5 h-5" />}
            {t.joinRoomBtn}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
