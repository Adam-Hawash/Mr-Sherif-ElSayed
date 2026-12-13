"use client";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { introEmbedSrc, streamableId } from "@/lib/intro-video";
export function videoGuardProps() {
  return {
    controlsList: "nodownload noremoteplayback",
    disablePictureInPicture: true,
    onContextMenu: function(e) {
      e.preventDefault();
    }
  };
}
export function ConfigVideoPlayer({ url, title, className }) {
  const stId = streamableId(url);
  const [mp4, setMp4] = useState("");
  const [poster, setPoster] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(function() {
    if (!stId) return;
    var alive = true;
    setMp4("");
    setPoster("");
    setFailed(false);
    fetch("/api/resolve-video?url=" + encodeURIComponent(url)).then(function(r) {
      return r.ok ? r.json() : Promise.reject(new Error("resolve failed"));
    }).then(function(d) {
      if (!alive) return;
      if (d && d.ok && d.mp4) {
        setMp4(String(d.mp4));
        setPoster(String(d.poster || ""));
      } else setFailed(true);
    }).catch(function() {
      if (alive) setFailed(true);
    });
    return function() {
      alive = false;
    };
  }, [url, stId]);
  const boxClass = className || "w-full h-full";
  if (stId) {
    if (mp4) {
      return <video
        key={mp4}
        src={mp4}
        poster={poster || void 0}
        controls
        preload="metadata"
        playsInline
        {...videoGuardProps()}
        className={boxClass}
      />;
    }
    if (failed) {
      return <iframe
        src={"https://streamable.com/e/" + stId}
        title={title || "Video"}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        loading="lazy"
        className={boxClass}
      />;
    }
    return <div className={boxClass + " flex items-center justify-center bg-black"}>
        <Loader2 className="h-8 w-8 animate-spin text-white/60" />
      </div>;
  }
  const embed = introEmbedSrc(url);
  if (embed) {
    return <iframe
      src={embed}
      title={title || "Video"}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
      loading="lazy"
      className={boxClass}
    />;
  }
  return <video src={url} controls preload="metadata" playsInline {...videoGuardProps()} className={boxClass} />;
}
export default ConfigVideoPlayer;
