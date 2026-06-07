"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Users, Crown, CheckCircle2, Circle, Play, Settings, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function LobbyUI({ initialRoom, currentPlayer }: { initialRoom: any; currentPlayer: any }) {
  const [room, setRoom] = useState(initialRoom);
  const [players, setPlayers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [readyLoading, setReadyLoading] = useState(false);
  const [configLoading, setConfigLoading] = useState<string | null>(null);
  const [optimisticReady, setOptimisticReady] = useState(false);
  const [optimisticConfig, setOptimisticConfig] = useState<Record<string, boolean>>(room.config || {});
  const supabase = createClient();
  const { t } = useLanguage();

  useEffect(() => {
    // initial fetch
    supabase.from("players").select("*").eq("room_id", room.id).order('seat_order', { ascending: true })
      .then(({ data }) => { if (data) setPlayers(data); });

    const roomSub = supabase.channel('room_updates')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` }, (payload) => {
        setRoom(payload.new);
        setOptimisticConfig(payload.new.config || {});
        if (payload.new.status !== 'lobby') {
          // RoomClient will handle redirect/re-render, but we can force refresh if needed
          window.location.reload();
        }
      })
      .subscribe();

    const playerSub = supabase.channel('player_updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players', filter: `room_id=eq.${room.id}` }, () => {
        supabase.from("players").select("*").eq("room_id", room.id).order('seat_order', { ascending: true })
          .then(({ data }) => { if (data) setPlayers(data); });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(roomSub);
      supabase.removeChannel(playerSub);
    }
  }, [room.id, supabase]);

  // Poll for player updates every 2 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      const { data } = await supabase
        .from("players")
        .select("*")
        .eq("room_id", room.id)
        .order('seat_order', { ascending: true });
      
      if (data) {
        setPlayers(data);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [room.id, supabase]);

  const myPlayer = players.find(p => p.id === currentPlayer.id) || currentPlayer;
  const isHost = myPlayer.id === room.host_id;
  const config = optimisticConfig;

  const toggleReady = async () => {
    if (readyLoading) return;
    
    try {
      setReadyLoading(true);
      setOptimisticReady(!myPlayer.is_ready);
      
      const { error } = await supabase
        .from("players")
        .update({ is_ready: !myPlayer.is_ready })
        .eq("id", myPlayer.id);
      
      if (error) {
        setOptimisticReady(myPlayer.is_ready);
        toast.error("Failed to update ready status");
      }
    } catch (err) {
      setOptimisticReady(myPlayer.is_ready);
      toast.error("Failed to update ready status");
    } finally {
      setReadyLoading(false);
    }
  };

  const updateConfig = async (role: string, enabled: boolean) => {
    if (!isHost || configLoading) return;
    
    try {
      setConfigLoading(role);
      setOptimisticConfig({ ...optimisticConfig, [role]: enabled });
      
      const newConfig = { ...optimisticConfig, [role]: enabled };
      const { error } = await supabase
        .from("rooms")
        .update({ config: newConfig })
        .eq("id", room.id);
      
      if (error) {
        setOptimisticConfig({ ...optimisticConfig, [role]: !enabled });
        toast.error("Failed to update role configuration");
      }
    } catch (err) {
      setOptimisticConfig({ ...optimisticConfig, [role]: !enabled });
      toast.error("Failed to update role configuration");
    } finally {
      setConfigLoading(null);
    }
  };

  const startGame = async () => {
    if (loading) return;
    
    try {
      setLoading(true);
      const res = await fetch("/api/game/start", { 
        method: "POST", 
        body: JSON.stringify({ roomId: room.id }),
        headers: { "Content-Type": "application/json" }
      });
      
      if (!res.ok) {
        const data = await res.json();
        alert("Failed to start game: " + (data.error || "Unknown error"));
        setLoading(false);
      }
    } catch (err) {
      alert("Failed to start game. Please try again.");
      setLoading(false);
    }
  };

  const allReady = players.length > 0 && players.every(p => p.is_ready);
  const validCount = players.length >= 5 && players.length <= 10;
  const canStart = allReady && validCount;

  const OPTIONAL_ROLES = ["Merlin", "Percival", "Morgana", "Assassin", "Mordred"];

  // Simple toast notification helper
  const toast = {
    error: (msg: string) => {
      console.error(msg);
    }
  };

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto p-4 md:p-8 pt-12">
      <div className="flex flex-col md:flex-row gap-8">
        
        {/* Left Col: Players */}
        <div className="flex-1 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-black uppercase text-neutral-100 flex items-center gap-3">
                {t.lobbyTitle} <span className="text-red-500 bg-red-500/10 px-3 py-1 rounded-lg border border-red-500/20">{room.code}</span>
              </h1>
              <p className="text-neutral-400 mt-2 font-medium">{t.waitingForHost}</p>
            </div>
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-2 text-center">
              <span className="block text-2xl font-black text-neutral-100">{players.length}<span className="text-neutral-500 text-lg">/10</span></span>
              <span className="text-xs text-neutral-500 uppercase font-bold text-center w-full block">{t.playersCountLbl}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {players.map(p => {
              const isCurrentPlayer = p.id === currentPlayer.id;
              const displayReady = isCurrentPlayer ? (optimisticReady !== undefined ? optimisticReady : p.is_ready) : p.is_ready;
              
              return (
                <div key={p.id} className={cn(
                  "bg-neutral-900/40 p-5 px-6 border rounded-2xl flex items-center justify-between transition-all",
                  isCurrentPlayer ? "border-neutral-700 shadow-lg bg-neutral-800/40" : "border-neutral-800",
                  displayReady ? "border-green-900/50 bg-green-950/10" : ""
                )}>
                  <div className="flex items-center gap-4">
                    {displayReady ? (
                      <CheckCircle2 className="w-6 h-6 text-green-500 drop-shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
                    ) : (
                      <Circle className="w-6 h-6 text-neutral-600" />
                    )}
                    <span className={cn("text-xl font-bold", isCurrentPlayer ? "text-white" : "text-neutral-300")}>
                      {p.display_name}
                      {p.id === room.host_id && " (Host)"}
                    </span>
                    {p.id === room.host_id && (
                      <Crown className="w-5 h-5 text-yellow-500 drop-shadow-[0_0_5px_rgba(234,179,8,0.5)] ml-2" />
                    )}
                  </div>
                  {isCurrentPlayer && (
                    <button 
                      onClick={toggleReady}
                      disabled={readyLoading}
                      className={cn(
                        "px-6 py-2 rounded-xl font-bold text-sm uppercase tracking-wider transition-all flex items-center gap-2",
                        readyLoading ? "opacity-70 cursor-not-allowed" : "",
                        displayReady
                          ? "bg-neutral-800 text-neutral-300 hover:bg-neutral-700" 
                          : "bg-red-900/40 text-red-400 border border-red-900/50 hover:bg-red-800/60 hover:text-red-100 shadow-[0_0_15px_-3px_rgba(220,38,38,0.3)]"
                      )}
                    >
                      {readyLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                      {displayReady ? t.notReady : t.ready}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Col: Settings & Start */}
        <div className="w-full md:w-96 space-y-6">
          <div className="bg-neutral-900/60 backdrop-blur-md border border-neutral-800 rounded-3xl p-6 shadow-xl space-y-6">
            <h3 className="text-xl font-bold text-neutral-200 flex items-center gap-2">
              <Settings className="w-5 h-5 text-neutral-400" /> {t.startingOptions}
            </h3>
            
            <div className="space-y-4">
              <div className="space-y-3">
                <h4 className="text-xs uppercase font-bold tracking-wider text-neutral-500">{t.optionalRoles}</h4>
                {OPTIONAL_ROLES.map(role => {
                  const localizedRole = ({
                    'Merlin': t.roleMerlin,
                    'Percival': t.rolePercival,
                    'Morgana': t.roleMorgana,
                    'Assassin': t.roleAssassin,
                    'Mordred': t.roleMordred
                  } as any)[role] || role;

                  const isLoading = configLoading === role;

                  return (
                    <label key={role} className={cn(
                      "flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer",
                      config[role] ? "bg-neutral-800/80 border-neutral-600" : "bg-neutral-900/40 border-neutral-800",
                      !isHost && "opacity-80 pointer-events-none",
                      isLoading && "opacity-70"
                    )}>
                      <span className={cn("font-medium flex items-center gap-2", config[role] ? "text-neutral-100" : "text-neutral-400")}>
                        {localizedRole}
                        {isLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                      </span>

                      <input 
                        type="checkbox" 
                        className="w-5 h-5 rounded accent-red-500 bg-neutral-800 border-neutral-700 cursor-pointer"
                        checked={!!config[role]}
                        onChange={(e) => updateConfig(role, e.target.checked)}
                        disabled={!isHost || configLoading !== null}
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            {isHost && (
              <div className="pt-4 border-t border-neutral-800">
                <button
                  onClick={startGame}
                  disabled={!canStart || loading}
                  className={cn(
                    "w-full flex items-center justify-center gap-2 py-4 rounded-xl font-black text-lg uppercase tracking-wider transition-all",
                    canStart 
                      ? "bg-white text-black hover:bg-neutral-200 hover:scale-[1.02] shadow-[0_0_20px_-5px_rgba(255,255,255,0.4)]"
                      : "bg-neutral-800 text-neutral-500 cursor-not-allowed"
                  )}
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" fill="currentColor" />}
                  {t.startGame}
                </button>
                {!validCount && (
                  <p className="text-xs text-red-500/80 text-center mt-3 font-medium">Require 5-10 players to start.</p>
                )}
                {validCount && !allReady && (
                  <p className="text-xs text-yellow-500/80 text-center mt-3 font-medium">Waiting for all players to be ready.</p>
                )}
              </div>
            )}
            {!isHost && (
              <div className="pt-4 border-t border-neutral-800 text-center text-sm font-medium text-neutral-500">
                {t.waitingForHost}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
