"use client";
import { useEffect, useState } from "react";
import { PlayCircle } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { useT } from "@/lib/i18n";
import { introVideoKind } from "@/lib/intro-video";
import { ConfigVideoPlayer } from "@/components/landing/ConfigVideoPlayer";
export function IntroVideoSection() {
  const T = useT();
  var siteConfig = useAppStore(function(s) {
    return s.siteConfig;
  });
  var setSiteConfig = useAppStore(function(s) {
    return s.setSiteConfig;
  });
  var configLoaded = useAppStore(function(s) {
    return s.configLoaded;
  });
  const [url, setUrl] = useState("");
  var initialCfg = typeof window !== "undefined" && window.__INITIAL_CONFIG__ || {};
  var cfg = configLoaded ? siteConfig : Object.keys(siteConfig).length > 0 ? siteConfig : initialCfg;
  useEffect(function() {
    if (!configLoaded && Object.keys(siteConfig).length === 0) {
      fetch("/api/config").then(function(r) {
        return r.json();
      }).then(function(data) {
        if (data && data.error && data.defaults) data = data.defaults;
        setSiteConfig(data);
        useAppStore.getState().setConfigLoaded(true);
      }).catch(function() {
      });
    }
  }, [configLoaded, siteConfig, setSiteConfig]);
  useEffect(function() {
    setUrl(String(cfg?.intro_video_url || "").trim());
  }, [cfg]);
  const kind = introVideoKind(url);
  if (kind === "none") return null;
  return <section id="intro" className="relative py-10 sm:py-14 bg-[#12121F] border-t border-white/5" dir="rtl">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="text-center mb-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#F97316]/15 px-4 py-1.5 text-sm font-medium text-[#FFD9B8] border border-[#F97316]/25">
            <PlayCircle className="h-4 w-4" />
            {T("\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0627\u0644\u062A\u0639\u0631\u064A\u0641\u064A", "Intro Video")}
          </span>
          <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-white">
            {T("\u0627\u062A\u0639\u0631\u0641 \u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u064A \u062F\u0642\u0627\u0626\u0642", "Get to know the platform in minutes")}
          </h2>
        </div>

        <div className="relative rounded-2xl overflow-hidden border-2 border-[#F97316]/30 shadow-2xl bg-black">
          <div className="aspect-video">
            <ConfigVideoPlayer url={url} title={T("\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0627\u0644\u062A\u0639\u0631\u064A\u0641\u064A", "Intro Video")} />
          </div>
        </div>
      </div>
    </section>;
}
export default IntroVideoSection;
