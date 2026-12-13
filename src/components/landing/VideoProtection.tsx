"use client";
import { useEffect } from "react";
export function VideoProtection() {
  useEffect(() => {
    const handleContextMenu = (e) => {
      const target = e.target;
      if (target.tagName === "VIDEO" || target.closest(".video-protected")) {
        e.preventDefault();
      }
    };
    const handleKeyDown = (e) => {
      const target = e.target;
      if (target.tagName === "VIDEO" || target.closest(".video-protected")) {
        if (e.key === "F12" || e.ctrlKey && e.shiftKey && (e.key === "I" || e.key === "i" || e.key === "S" || e.key === "s" || e.key === "C" || e.key === "c") || e.ctrlKey && (e.key === "s" || e.key === "S" || e.key === "u" || e.key === "U") || e.key === "PrintScreen") {
          e.preventDefault();
          e.stopPropagation();
          return false;
        }
      }
    };
    const handleDragStart = (e) => {
      const target = e.target;
      if (target.tagName === "VIDEO" || target.tagName === "IMG" || target.closest(".video-protected")) {
        e.preventDefault();
      }
    };
    const handleVisibilityChange = () => {
      const videos = document.querySelectorAll("video.video-protected");
      if (document.hidden) {
        videos.forEach((v) => {
          v.pause();
        });
      }
    };
    document.addEventListener("contextmenu", handleContextMenu, true);
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("dragstart", handleDragStart, true);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("contextmenu", handleContextMenu, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("dragstart", handleDragStart, true);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);
  return null;
}
