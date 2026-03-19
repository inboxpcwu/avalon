"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { motion } from "framer-motion";
import { Loader2, Crown, Swords } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function Home() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const router = useRouter();
  const supabase = createClient();
  const { t } = useLanguage();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        supabase.auth.signInAnonymously().then(({ error }) => {
          if (error) {
            console.error("Auth error:", error);
            alert("Authentication failed: " + error.message + "\n\nPlease ensure 'Anonymous Sign-ins' is enabled in your Supabase project settings under Authentication -> Providers.");
          }
          setAuthReady(true);
        });
      } else {
        setAuthReady(true);
      }
    });
  }, [supabase]);

  async function handleCreateRoom() {
    setLoading(true);
    const res = await fetch("/api/room/create", { method: "POST" });
    if (res.ok) {
      const { code } = await res.json();
      router.push(`/room/${code}`);
    } else {
      setLoading(false);
      alert(t.failedToCreate);
    }
  }

  function handleJoinRoom(e: React.FormEvent) {
    e.preventDefault();
    if (code.length === 6) {
      setLoading(true);
      router.push(`/room/${code.toUpperCase()}`);
    }
  }

  return (
    <main className="flex-1 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-red-900/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-900/10 blur-[100px] rounded-full pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="z-10 flex flex-col items-center max-w-md w-full space-y-12"
      >
        <div className="text-center space-y-4">
          <motion.div 
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1, repeat: Infinity, repeatType: "reverse" }}
            className="flex justify-center mb-6"
          >
            <Swords className="w-16 h-16 text-yellow-500/80" />
          </motion.div>
          <h1 className="text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-br from-neutral-100 to-neutral-500 drop-shadow-sm uppercase">
            {t.appTitle.split(' ')[0]} <span className="text-red-500/90">{t.appTitle.split(' ')[1] || ''}</span>
          </h1>
          <p className="text-neutral-400 font-medium">{t.appSubtitle}</p>
        </div>

        {!authReady ? (
          <div className="flex flex-col items-center justify-center h-48 space-y-4">
            <Loader2 className="w-8 h-8 animate-spin text-red-500/80" />
            <p className="text-neutral-500 text-sm animate-pulse">{t.establishingLink}</p>
          </div>
        ) : (
          <div className="w-full space-y-6 bg-neutral-900/50 backdrop-blur-xl p-8 rounded-3xl border border-neutral-800/50 shadow-2xl">
            <button
              onClick={handleCreateRoom}
              disabled={loading}
              className={cn(
                "w-full group relative flex items-center justify-center gap-3 bg-neutral-100 text-neutral-950 px-6 py-4 rounded-xl font-bold text-lg transition-all",
                "hover:bg-white hover:scale-[1.02] hover:shadow-[0_0_30px_-5px_rgba(255,255,255,0.3)]",
                "disabled:opacity-50 disabled:pointer-events-none"
              )}
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Crown className="w-5 h-5" />}
              {t.createNewGame}
            </button>

            <div className="relative flex items-center py-2">
              <div className="flex-grow border-t border-neutral-800"></div>
              <span className="flex-shrink-0 mx-4 text-neutral-500 text-sm font-medium">{t.or}</span>
              <div className="flex-grow border-t border-neutral-800"></div>
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="code" className="text-xs font-semibold text-neutral-400 uppercase tracking-wider ml-1">
                  {t.roomCode}
                </label>
                <input
                  id="code"
                  type="text"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder={t.roomCodePlaceholder}
                  disabled={loading}
                  className="w-full bg-neutral-950/50 border border-neutral-800 rounded-xl px-5 py-4 text-center text-2xl font-mono tracking-widest text-neutral-100 placeholder:text-neutral-700 outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 transition-all uppercase"
                />
              </div>
              <button
                type="submit"
                disabled={code.length !== 6 || loading}
                className={cn(
                  "w-full bg-neutral-800 text-neutral-300 px-6 py-4 rounded-xl font-bold text-lg transition-all",
                  "hover:bg-neutral-700 hover:text-white",
                  "disabled:opacity-50 disabled:pointer-events-none",
                  code.length === 6 && "bg-red-900/40 text-red-100 hover:bg-red-800/60 shadow-[0_0_20px_-5px_rgba(220,38,38,0.3)] border border-red-800/50"
                )}
              >
                {t.joinGame}
              </button>
            </form>
          </div>
        )}
      </motion.div>
    </main>
  );
}
