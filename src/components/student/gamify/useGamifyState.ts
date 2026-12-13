"use client";
import { useCallback, useEffect, useRef, useState } from "react";
export function useGamifyState(studentId, grade) {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const inFlight = useRef(false);
  const pendingRefresh = useRef(false);
  const refresh = useCallback(async function() {
    if (!studentId) return;
    if (inFlight.current) {
      pendingRefresh.current = true;
      return;
    }
    inFlight.current = true;
    try {
      const res = await fetch("/api/gamify/state?studentId=" + encodeURIComponent(studentId), { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(String(data && data.error || "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u062D\u0627\u0644\u0629 \u0627\u0644\u062A\u062D\u062F\u064A"));
      setState(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u062D\u0627\u0644\u0629 \u0627\u0644\u062A\u062D\u062F\u064A");
    } finally {
      inFlight.current = false;
      setLoading(false);
      if (pendingRefresh.current) {
        pendingRefresh.current = false;
        void refresh();
      }
    }
  }, [studentId]);
  useEffect(function() {
    if (!studentId) {
      return;
    }
    const kick = setTimeout(function() {
      setLoading(true);
      refresh();
    }, 0);
    const timer = setInterval(function() {
      refresh();
    }, 6e4);
    const onSync = function() {
      refresh();
    };
    window.addEventListener("gamify-state-updated", onSync);
    return function() {
      clearTimeout(kick);
      clearInterval(timer);
      window.removeEventListener("gamify-state-updated", onSync);
    };
  }, [studentId, grade, refresh]);
  return { state, loading, error, refresh };
}
