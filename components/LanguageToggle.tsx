"use client";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { Globe } from "lucide-react";

export default function LanguageToggle() {
  const { lang, setLang } = useLanguage();

  return (
    <button
      onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}
      className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-neutral-900/80 hover:bg-neutral-800 text-white px-4 py-2 rounded-full border border-neutral-700 shadow-xl backdrop-blur-md transition-all font-medium text-sm"
    >
      <Globe className="w-4 h-4" />
      {lang === 'en' ? '中文' : 'English'}
    </button>
  );
}
