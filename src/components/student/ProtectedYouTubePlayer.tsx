// eslint-disable-next-line react-hooks/exhaustive-deps
// eslint-disable-next-line @next/next/no-img-element
"use client";
import { getMyPhone } from "@/lib/my-identity";
import { useState, useEffect, useRef } from "react";
import { Maximize, Minimize, X, Settings, Check } from "lucide-react";
import { VideoWatermark } from "@/components/student/VideoWatermark";
var ytApiPromise = null;
function loadYouTubeAPI() {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  var w = window;
  if (w.YT && w.YT.Player) return Promise.resolve(w.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise(function(resolve) {
    var prev = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = function() {
      if (prev) try {
        prev();
      } catch (e) {
      }
      resolve(w.YT);
    };
    var tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}
function formatTime(sec) {
  if (!sec || !isFinite(sec)) return "0:00";
  var s = Math.floor(sec);
  var h = Math.floor(s / 3600);
  var m = Math.floor(s % 3600 / 60);
  var ss = s % 60;
  if (h > 0) return h + ":" + String(m).padStart(2, "0") + ":" + String(ss).padStart(2, "0");
  return m + ":" + String(ss).padStart(2, "0");
}
function fmtDur(sec) {
  return formatTime(sec);
}
var STANDARD_QUALITIES = ["hd2160", "hd1440", "hd1080", "hd720", "large", "medium", "small", "tiny"];
function qualityLabel(q) {
  if (q === "top") return "\u0639\u0627\u0644\u064A\u0629";
  if (q === "auto" || q === "default") return "\u062A\u0644\u0642\u0627\u0626\u064A";
  var map = { highres: "2160p+", hd2160: "2160p", hd1440: "1440p", hd1080: "1080p", hd720: "720p", large: "480p", medium: "360p", small: "240p", tiny: "144p" };
  return map[q] || q;
}
var Q_RANK = { highres: 10, hd2160: 10, hd1440: 9, hd1080: 8, hd720: 7, large: 6, medium: 5, small: 4, tiny: 3 };
function highestAvailable(p) {
  try {
    var levels = p && p.getAvailableQualityLevels ? p.getAvailableQualityLevels() : [];
    for (var i = 0; i < levels.length; i++) {
      if (levels[i] && levels[i] !== "auto" && levels[i] !== "default") return levels[i];
    }
  } catch (e) {
  }
  return "hd720";
}
function resolveLockLevel(p, wanted) {
  try {
    var levels = p && p.getAvailableQualityLevels ? p.getAvailableQualityLevels() : [];
    var clean = [];
    for (var i = 0; i < levels.length; i++) {
      if (levels[i] && levels[i] !== "auto" && levels[i] !== "default" && STANDARD_QUALITIES.indexOf(levels[i]) >= 0) clean.push(levels[i]);
    }
    if (clean.indexOf(wanted) >= 0) return wanted;
    if (clean.length === 0) return wanted;
    var wr = Q_RANK[wanted] || 0;
    var above = null;
    var below = null;
    for (var j = 0; j < clean.length; j++) {
      var r = Q_RANK[clean[j]] || 0;
      if (r > wr && (above === null || r < (Q_RANK[above] || 0))) above = clean[j];
      if (r < wr && (below === null || r > (Q_RANK[below] || 0))) below = clean[j];
    }
    return above || below || wanted;
  } catch (e) {
    return wanted;
  }
}
export function ProtectedYouTubePlayer({
  ytId,
  poster,
  videoId,
  studentId,
  studentName,
  studentPhone,
  onWatch,
  autoplay
}) {
  const playerHostRef = useRef(null);
  const playerRef = useRef(null);
  const containerRef = useRef(null);
  const progressRef = useRef(null);
  const lastReportRef = useRef(-1);
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fakeFs, setFakeFs] = useState(false);
  const [rotated, setRotated] = useState(false);
  const [vp, setVp] = useState({ w: 0, h: 0 });
  const hideTimerRef = useRef(null);
  const pendingPlayRef = useRef(!!autoplay);
  const onWatchRef = useRef(onWatch);
  const lastToggleRef = useRef(0);
  const playWatchdogRef = useRef(null);
  const mutedFallbackRef = useRef(false);
  const [needsUnmute, setNeedsUnmute] = useState(false);
  const scrubbingRef = useRef(false);
  const lastMoveSeekRef = useRef(0);
  const [scrubbing, setScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState(null);
  const [captionsOn, setCaptionsOn] = useState(false);
  const captionsOnRef = useRef(false);
  const ccPickTimerRef = useRef(null);
  const toggleCaptionsRef = useRef(() => {
  });
  const [recMsg, setRecMsg] = useState("");
  const recTimerRef = useRef(null);
  function warnRecording(msg) {
    setRecMsg(msg);
    if (recTimerRef.current) clearTimeout(recTimerRef.current);
    recTimerRef.current = setTimeout(function() {
      setRecMsg("");
    }, 2600);
  }
  useEffect(function() {
    function onKey(e) {
      var k = (e.key || "").toLowerCase();
      if (k === "c" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof toggleCaptionsRef.current === "function") toggleCaptionsRef.current();
        return;
      }
      if (e.key === "F10") {
        e.preventDefault();
        warnRecording("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (k === "u" || k === "s")) {
        e.preventDefault();
        warnRecording("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === "i" || k === "j" || k === "k")) {
        e.preventDefault();
        warnRecording("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629");
        return;
      }
      if (e.ctrlKey && e.shiftKey && (k === "r" || k === "s")) {
        e.preventDefault();
        warnRecording("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629");
        return;
      }
      if (/^f([1-9]|1[0-2])$/.test(k)) {
        e.preventDefault();
        warnRecording("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629");
        return;
      }
      if (k === "printscreen" || e.keyCode === 44) {
        warnRecording("\u{1F6E1}\uFE0F \u0627\u0644\u062E\u0627\u0635\u064A\u0629 \u062F\u064A \u0645\u0645\u0646\u0648\u0639\u0629");
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText("\u{1F512} \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0645\u062D\u0645\u064A \u2014 Mr Sherif ElSayed").catch(function() {
          });
        } catch (err) {
        }
      }
    }
    function onCtx(e) {
      e.preventDefault();
      warnRecording("\u{1F6AB} \u0643\u0644\u064A\u0643 \u064A\u0645\u064A\u0646 \u0645\u0645\u0646\u0648\u0639");
    }
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("contextmenu", onCtx, true);
    return function() {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("contextmenu", onCtx, true);
      if (recTimerRef.current) clearTimeout(recTimerRef.current);
    };
  }, []);
  const hardReloadCountRef = useRef(0);
  const cropRef = useRef(null);
  const [hostDim, setHostDim] = useState({ w: 1920, h: 1080 });
  const [hostScale, setHostScale] = useState(1);
  useEffect(function() {
    function measure() {
      var el = cropRef.current;
      if (!el) return;
      var w = el.clientWidth || 0;
      var h = el.clientHeight || 0;
      if (w <= 0 || h <= 0) return;
      var dim = { w: 1920, h: 1080 };
      if (w > dim.w || h > dim.h) dim = { w, h };
      setHostDim(dim);
      setHostScale(Math.min(w / dim.w, h / dim.h));
    }
    measure();
    var ro = null;
    try {
      ro = new window.ResizeObserver(measure);
      if (cropRef.current) ro.observe(cropRef.current);
    } catch (e) {
    }
    window.addEventListener("resize", measure);
    return function() {
      try {
        if (ro) ro.disconnect();
      } catch (e) {
      }
      window.removeEventListener("resize", measure);
    };
  }, []);
  const savedSecondsRef = useRef(0);
  const maxSeenRef = useRef(0);
  const durationReportedRef = useRef(false);
  const [qualityLevels, setQualityLevels] = useState([]);
  const [selectedQuality, setSelectedQuality] = useState("top");
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [actualQuality, setActualQuality] = useState("");
  const selectedQualityRef = useRef("top");
  const lastQualityApplyRef = useRef(0);
  const mismatchSinceRef = useRef(0);
  const lastHardReloadRef = useRef(0);
  const earlyPinnedRef = useRef(false);
  useEffect(function() {
    selectedQualityRef.current = selectedQuality;
  }, [selectedQuality]);
  useEffect(function() {
    onWatchRef.current = onWatch;
  }, [onWatch]);
  function applyCcTrack(p) {
    try {
      var tl = p && p.getOption ? p.getOption("captions", "tracklist") || [] : [];
      if (tl && tl.length) {
        var t = tl[0];
        for (var i = 0; i < tl.length; i++) {
          var lc = String(tl[i] && tl[i].languageCode || "").toLowerCase();
          if (lc.indexOf("ar") === 0) {
            t = tl[i];
            break;
          }
        }
        p.setOption("captions", "track", t);
        return true;
      }
    } catch (e) {
    }
    return false;
  }
  function toggleCaptions() {
    var p = playerRef.current;
    if (!p || !p.loadModule) {
      warnRecording("\u0627\u0644\u0645\u0634\u063A\u0644 \u0628\u064A\u062A\u062C\u0647\u0632\u2026 \u062C\u0631\u0628 \u062A\u0627\u0646\u064A \u0628\u0639\u062F \u062B\u0627\u0646\u064A\u0629");
      return;
    }
    var next = !captionsOnRef.current;
    captionsOnRef.current = next;
    setCaptionsOn(next);
    if (ccPickTimerRef.current) {
      clearTimeout(ccPickTimerRef.current);
      ccPickTimerRef.current = null;
    }
    if (next) {
      try {
        p.loadModule("captions");
      } catch (e) {
      }
      ccPickTimerRef.current = setTimeout(function() {
        ccPickTimerRef.current = null;
        var pp = playerRef.current;
        if (!pp || !captionsOnRef.current) return;
        if (!applyCcTrack(pp)) {
          captionsOnRef.current = false;
          setCaptionsOn(false);
          try {
            pp.unloadModule && pp.unloadModule("captions");
          } catch (e) {
          }
          warnRecording("\u0645\u0641\u064A\u0634 \u062A\u0631\u062C\u0645\u0629 \u0645\u062A\u0627\u062D\u0629 \u0644\u0644\u0641\u064A\u062F\u064A\u0648 \u062F\u0647");
        } else {
          warnRecording("\u0627\u0644\u062A\u0631\u062C\u0645\u0629: \u0645\u0641\u0639\u0644\u0629 \u2713");
        }
      }, 700);
    } else {
      try {
        p.setOption && p.setOption("captions", "track", {});
      } catch (e) {
      }
      try {
        p.unloadModule && p.unloadModule("captions");
      } catch (e) {
      }
      warnRecording("\u0627\u0644\u062A\u0631\u062C\u0645\u0629: \u0645\u062A\u0648\u0642\u0641\u0629");
    }
  }
  useEffect(function() {
    toggleCaptionsRef.current = toggleCaptions;
  });
  function tryLockLandscape() {
    try {
      var so = screen.orientation;
      if (so && so.lock) {
        var pr = so.lock("landscape");
        if (pr && pr.catch) pr.catch(function() {
        });
      }
    } catch (e) {
    }
  }
  function tryUnlockOrientation() {
    try {
      var so = screen.orientation;
      if (so && so.unlock) so.unlock();
    } catch (e) {
    }
  }
  useEffect(function() {
    var onFsChange = function() {
      var d = document;
      var fs = !!(d.fullscreenElement || d.webkitFullscreenElement);
      setIsFullscreen(fs);
      if (fs) tryLockLandscape();
      else tryUnlockOrientation();
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return function() {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
      tryUnlockOrientation();
    };
  }, []);
  useEffect(function() {
    var fsActiveNow = isFullscreen || fakeFs;
    if (!fsActiveNow) {
      setRotated(false);
      return;
    }
    function measure() {
      try {
        var w = window.innerWidth || 0;
        var h = window.innerHeight || 0;
        setVp({ w, h });
        setRotated(h > w);
      } catch (e) {
      }
    }
    measure();
    var t1 = setTimeout(measure, 250);
    var t2 = setTimeout(measure, 800);
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    return function() {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
    };
  }, [isFullscreen, fakeFs]);
  useEffect(function() {
    if (playing && !showQualityMenu) {
      hideTimerRef.current = setTimeout(function() {
        setShowControls(false);
      }, 3e3);
    } else {
      setShowControls(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    }
    return function() {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [playing, showControls, showQualityMenu]);
  function refreshQualityLevels(p) {
    try {
      var lv = p && p.getAvailableQualityLevels ? p.getAvailableQualityLevels() : [];
      var cl = [];
      for (var i = 0; i < lv.length; i++) {
        if (lv[i] && lv[i] !== "auto" && lv[i] !== "default" && STANDARD_QUALITIES.indexOf(lv[i]) >= 0) cl.push(lv[i]);
      }
      if (!cl.length) return;
      setQualityLevels(function(prev) {
        var prevTop = prev.length ? Q_RANK[prev[0]] || 0 : -1;
        var nextTop = Q_RANK[cl[0]] || 0;
        if (nextTop > prevTop || prev.length === 0) return cl;
        if (cl.length > prev.length) return cl;
        return prev;
      });
    } catch (err) {
    }
  }
  function applyQuality(q) {
    var p = playerRef.current;
    if (!p) return;
    try {
      if (q === "top") {
        var best = highestAvailable(p);
        if (p.setPlaybackQualityRange) p.setPlaybackQualityRange(best, best);
        if (p.setPlaybackQuality) p.setPlaybackQuality(best);
      } else if (q === "auto") {
        if (p.setPlaybackQualityRange) p.setPlaybackQualityRange("auto", "auto");
        if (p.setPlaybackQuality) p.setPlaybackQuality("auto");
      } else {
        if (p.setPlaybackQualityRange) p.setPlaybackQualityRange(q, q);
        if (p.setPlaybackQuality) p.setPlaybackQuality(q);
      }
    } catch (e) {
    }
    lastQualityApplyRef.current = Date.now();
  }
  function hardReloadStream(target) {
    var p = playerRef.current;
    if (!p || !ytId) return;
    try {
      var t = (p.getCurrentTime ? p.getCurrentTime() : 0) || 0;
      if (p.loadVideoById) p.loadVideoById({ videoId: ytId, startSeconds: Math.max(0, t), suggestedQuality: target });
    } catch (e) {
    }
    lastQualityApplyRef.current = Date.now();
  }
  function forceQuality(target) {
    var p = playerRef.current;
    if (!target || target === "auto" || !p) return;
    try {
      if (p.setPlaybackQualityRange) p.setPlaybackQualityRange(target, target);
    } catch (e) {
    }
    try {
      if (p.setPlaybackQuality) p.setPlaybackQuality(target);
    } catch (e) {
    }
    try {
      var t = (p.getCurrentTime ? p.getCurrentTime() : 0) || 0;
      if (p.seekTo) p.seekTo(Math.max(0, t + 0.01), true);
    } catch (e) {
    }
    setTimeout(function() {
      var pp = playerRef.current;
      if (!pp) return;
      try {
        if (pp.setPlaybackQualityRange) pp.setPlaybackQualityRange(target, target);
      } catch (e) {
      }
      try {
        if (pp.setPlaybackQuality) pp.setPlaybackQuality(target);
      } catch (e) {
      }
    }, 1e3);
    setTimeout(function() {
      var pp = playerRef.current;
      if (!pp) return;
      try {
        if (pp.setPlaybackQualityRange) pp.setPlaybackQualityRange(target, target);
      } catch (e) {
      }
      try {
        if (pp.setPlaybackQuality) pp.setPlaybackQuality(target);
      } catch (e) {
      }
    }, 3e3);
    setTimeout(function() {
      var pp = playerRef.current;
      if (!pp) return;
      try {
        if (pp.setPlaybackQualityRange) pp.setPlaybackQualityRange(target, target);
      } catch (e) {
      }
      try {
        if (pp.setPlaybackQuality) pp.setPlaybackQuality(target);
      } catch (e) {
      }
    }, 6e3);
    lastQualityApplyRef.current = Date.now();
  }
  useEffect(function() {
    var cancelled = false;
    earlyPinnedRef.current = false;
    loadYouTubeAPI().then(function(YT) {
      if (cancelled || !playerHostRef.current) return;
      playerRef.current = new YT.Player(playerHostRef.current, {
        videoId: ytId,
        width: "100%",
        height: "100%",
        playerVars: {
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          iv_load_policy: 3,
          fs: 0,
          playsinline: 1,
          cc_load_policy: 0,
          hd: 1,
          autoplay: autoplay ? 1 : 0
        },
        events: {
          onReady: function(e) {
            if (cancelled) return;
            setReady(true);
            if (!captionsOnRef.current) {
              try {
                e.target.unloadModule && e.target.unloadModule("captions");
              } catch (err) {
              }
              try {
                e.target.setOption && e.target.setOption("captions", "track", {});
              } catch (err) {
              }
            }
            try {
              setDuration(e.target.getDuration() || 0);
            } catch (err) {
            }
            applyQuality(selectedQualityRef.current);
            if (studentId && videoId) {
              fetch("/api/video-progress?studentId=" + encodeURIComponent(studentId) + "&videoId=" + encodeURIComponent(videoId) + "&phone=" + encodeURIComponent(getMyPhone())).then(function(r) {
                return r.ok ? r.json() : null;
              }).then(function(data) {
                if (cancelled) return;
                var row = data && data.progress && data.progress[0];
                if (!row) return;
                var saved = Number(row.watchedSeconds) || 0;
                var total = Number(row.totalSeconds) || 0;
                if (!total) {
                  try {
                    total = e.target.getDuration() || 0;
                  } catch (err) {
                  }
                }
                maxSeenRef.current = saved;
                if (saved > 5 && (!total || saved < total - 3)) {
                  savedSecondsRef.current = saved;
                  try {
                    e.target.seekTo(saved, true);
                  } catch (err) {
                  }
                  setCurrentTime(saved);
                  if (total) setDuration(total);
                }
              }).catch(function() {
              });
            }
            try {
              var levels = e.target.getAvailableQualityLevels ? e.target.getAvailableQualityLevels() : [];
              var clean = [];
              for (var i = 0; i < levels.length; i++) {
                if (levels[i] && levels[i] !== "auto" && levels[i] !== "default" && STANDARD_QUALITIES.indexOf(levels[i]) >= 0) clean.push(levels[i]);
              }
              setQualityLevels(clean);
            } catch (err) {
              setQualityLevels([]);
            }
            if (pendingPlayRef.current) {
              pendingPlayRef.current = false;
              startPlaybackWithWatchdog(e.target);
              if (onWatchRef.current) onWatchRef.current();
            }
          },
          onPlaybackQualityChange: function(e) {
            if (cancelled) return;
            var wanted = selectedQualityRef.current;
            if (wanted === "auto") return;
            try {
              var effQ = wanted === "top" ? highestAvailable(e.target) : resolveLockLevel(e.target, wanted);
              var curQ = e.target.getPlaybackQuality ? e.target.getPlaybackQuality() : "";
              if (effQ && curQ && curQ !== "unknown" && curQ !== "auto" && (Q_RANK[curQ] || 0) !== (Q_RANK[effQ] || 0) && Date.now() - lastQualityApplyRef.current > 2500) {
                applyQuality(wanted);
              }
            } catch (err) {
            }
          },
          onStateChange: function(e) {
            if (cancelled) return;
            if (e.data === 1) {
              setStarted(true);
              setPlaying(true);
              setShowControls(true);
              if (!captionsOnRef.current) {
                try {
                  e.target.unloadModule && e.target.unloadModule("captions");
                } catch (err) {
                }
              } else {
                try {
                  applyCcTrack(e.target);
                } catch (err) {
                }
              }
              applyQuality(selectedQualityRef.current);
              if (!earlyPinnedRef.current && selectedQualityRef.current !== "auto") {
                earlyPinnedRef.current = true;
                setTimeout(function() {
                  var pp = playerRef.current;
                  if (!pp || selectedQualityRef.current === "auto") return;
                  try {
                    if (pp.getPlayerState && pp.getPlayerState() !== 1) return;
                    var effE = selectedQualityRef.current === "top" ? highestAvailable(pp) : resolveLockLevel(pp, selectedQualityRef.current);
                    var curE = pp.getPlaybackQuality ? pp.getPlaybackQuality() : "";
                    if (effE && curE && curE !== "unknown" && curE !== "auto" && (Q_RANK[curE] || 0) < (Q_RANK[effE] || 0)) {
                      hardReloadStream(effE);
                    }
                  } catch (err) {
                  }
                }, 2500);
              }
              refreshQualityLevels(e.target);
              var rpt = [1500, 4e3, 8e3, 14e3];
              for (var ri = 0; ri < rpt.length; ri++) {
                ;
                (function(delay) {
                  setTimeout(function() {
                    var pp = playerRef.current;
                    if (!pp || cancelled) return;
                    try {
                      if (pp.getPlayerState && pp.getPlayerState() !== 1 && pp.getPlayerState() !== 3) return;
                    } catch (err) {
                    }
                    refreshQualityLevels(pp);
                  }, delay);
                })(rpt[ri]);
              }
            } else if (e.data === 2) setPlaying(false);
            else if (e.data === 5) {
              if (pendingPlayRef.current) {
                pendingPlayRef.current = false;
                startPlaybackWithWatchdog(e.target);
                if (onWatchRef.current) onWatchRef.current();
              }
            } else if (e.data === 0) {
              setPlaying(false);
              setStarted(false);
              setShowControls(true);
              reportWatched(999999);
            }
          }
        }
      });
    }).catch(function() {
    });
    return function() {
      cancelled = true;
      try {
        if (playerRef.current && playerRef.current.destroy) playerRef.current.destroy();
      } catch (e) {
      }
      playerRef.current = null;
    };
  }, [ytId]);
  useEffect(function() {
    var timer = setInterval(function() {
      var p = playerRef.current;
      if (!p || !p.getCurrentTime) return;
      try {
        var t = p.getCurrentTime() || 0;
        var d = p.getDuration() || 0;
        if (!scrubbingRef.current) setCurrentTime(t);
        if (d) setDuration(d);
        if (videoId && d > 0 && !durationReportedRef.current) {
          durationReportedRef.current = true;
          fetch("/api/video-duration", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ videoId, durationSec: Math.round(d) })
          }).catch(function() {
          });
        }
        if (p.getVideoLoadedFraction) setBuffered((p.getVideoLoadedFraction() || 0) * 100);
        var wanted = selectedQualityRef.current;
        if (p.getPlaybackQuality) {
          try {
            var aq = p.getPlaybackQuality();
            if (aq && aq !== "unknown") {
              setActualQuality(function(prev) {
                return prev === aq ? prev : aq;
              });
            }
          } catch (e) {
          }
        }
        if (wanted !== "auto" && p.getPlaybackQuality) {
          var eff = wanted === "top" ? highestAvailable(p) : resolveLockLevel(p, wanted);
          var cur = p.getPlaybackQuality();
          var curRank = Q_RANK[cur] || 0;
          var effRank = Q_RANK[eff] || 0;
          if (eff && cur && cur !== "unknown" && cur !== "auto" && curRank !== effRank) {
            if (mismatchSinceRef.current === 0) mismatchSinceRef.current = Date.now();
            var misFor = Date.now() - mismatchSinceRef.current;
            if (misFor > 25e3 && Date.now() - lastHardReloadRef.current > 3e4 && hardReloadCountRef.current < 3) {
              lastHardReloadRef.current = Date.now();
              mismatchSinceRef.current = 0;
              hardReloadCountRef.current++;
              hardReloadStream(eff);
            } else if (misFor > 8e3) {
              if (Date.now() - lastQualityApplyRef.current > 1e4) forceQuality(eff);
            } else if (Date.now() - lastQualityApplyRef.current > 2500) {
              applyQuality(wanted);
            }
          } else {
            mismatchSinceRef.current = 0;
          }
        }
        if (!captionsOnRef.current) {
          try {
            if (p.unloadModule) p.unloadModule("captions");
          } catch (e) {
          }
          try {
            if (p.setOption) p.setOption("captions", "track", {});
          } catch (e) {
          }
        }
        if (studentId && videoId && t > 0) {
          if (t > maxSeenRef.current) maxSeenRef.current = t;
          var bucket = Math.floor(t / 5);
          if (bucket !== lastReportRef.current) {
            lastReportRef.current = bucket;
            reportWatched(maxSeenRef.current, d);
          }
        }
      } catch (e) {
      }
    }, 500);
    return function() {
      clearInterval(timer);
    };
  }, [studentId, videoId]);
  function reportWatched(seconds, total) {
    if (!studentId || !videoId) return;
    fetch("/api/video-progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, videoId, phone: getMyPhone(), watchedSeconds: seconds, totalSeconds: total || duration || 1 })
    }).catch(function() {
    });
  }
  function startPlaybackWithWatchdog(p) {
    if (playWatchdogRef.current) {
      clearInterval(playWatchdogRef.current);
      playWatchdogRef.current = null;
    }
    try {
      p.playVideo();
    } catch (e) {
    }
    var attempts = 0;
    playWatchdogRef.current = setInterval(function() {
      var st = -1;
      try {
        st = p.getPlayerState ? p.getPlayerState() : -1;
      } catch (e) {
      }
      if (st === 1 || st === 3) {
        clearInterval(playWatchdogRef.current);
        playWatchdogRef.current = null;
        return;
      }
      attempts++;
      if (attempts >= 3) {
        clearInterval(playWatchdogRef.current);
        playWatchdogRef.current = null;
        try {
          p.mute();
          mutedFallbackRef.current = true;
          setNeedsUnmute(true);
          p.playVideo();
        } catch (e) {
        }
      } else {
        try {
          p.playVideo();
        } catch (e) {
        }
      }
    }, 700);
  }
  function unmuteAudio() {
    var p = playerRef.current;
    try {
      if (p) {
        p.unMute();
        p.setVolume && p.setVolume(100);
      }
    } catch (e) {
    }
    mutedFallbackRef.current = false;
    setNeedsUnmute(false);
  }
  function togglePlay() {
    var p = playerRef.current;
    if (!p || !p.playVideo) return;
    var now = Date.now();
    if (now - lastToggleRef.current < 350) return;
    lastToggleRef.current = now;
    if (!ready) {
      pendingPlayRef.current = true;
    }
    try {
      if (playing) {
        if (playWatchdogRef.current) {
          clearInterval(playWatchdogRef.current);
          playWatchdogRef.current = null;
        }
        p.pauseVideo();
      } else {
        startPlaybackWithWatchdog(p);
        if (!started && onWatchRef.current) onWatchRef.current();
      }
    } catch (e) {
    }
  }
  function handleVideoAreaClick() {
    if (showQualityMenu) {
      setShowQualityMenu(false);
      return;
    }
    togglePlay();
  }
  function seekRatioFromClientX(clientX) {
    var bar = progressRef.current;
    if (!bar) return 0;
    var rect = bar.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }
  function handleSeekPointerDown(e) {
    var p = playerRef.current;
    if (!p || !p.seekTo || !duration) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {
    }
    scrubbingRef.current = true;
    setScrubbing(true);
    var t = seekRatioFromClientX(e.clientX) * duration;
    setScrubTime(t);
    setCurrentTime(t);
    lastMoveSeekRef.current = Date.now();
    try {
      p.seekTo(t, false);
    } catch (err) {
    }
  }
  function handleSeekPointerMove(e) {
    if (!scrubbingRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    var p = playerRef.current;
    var t = seekRatioFromClientX(e.clientX) * (duration || 0);
    setScrubTime(t);
    setCurrentTime(t);
    var nowMs = Date.now();
    if (nowMs - lastMoveSeekRef.current > 250) {
      lastMoveSeekRef.current = nowMs;
      try {
        if (p && p.seekTo && duration) p.seekTo(t, false);
      } catch (err) {
      }
    }
  }
  function handleSeekPointerUp(e) {
    if (!scrubbingRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    scrubbingRef.current = false;
    setScrubbing(false);
    setScrubTime(null);
    var p = playerRef.current;
    var t = seekRatioFromClientX(e.clientX) * (duration || 0);
    try {
      if (p && p.seekTo && duration) p.seekTo(t, true);
    } catch (err) {
    }
    setCurrentTime(t);
  }
  function skipSeconds(sec) {
    var p = playerRef.current;
    if (!p || !p.seekTo) return;
    var base = (p.getCurrentTime ? p.getCurrentTime() : 0) || currentTime;
    var total = duration || 0;
    var t = Math.max(0, Math.min(total > 0 ? total - 0.5 : base + sec, base + sec));
    try {
      p.seekTo(t, true);
    } catch (err) {
    }
    setCurrentTime(t);
    setShowControls(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(function() {
      setShowControls(false);
    }, 3e3);
  }
  function handleFullscreen(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    var d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      if (d.exitFullscreen) d.exitFullscreen().catch(function() {
      });
      else if (d.webkitExitFullscreen) d.webkitExitFullscreen();
      tryUnlockOrientation();
      return;
    }
    if (fakeFs) {
      setFakeFs(false);
      tryUnlockOrientation();
      return;
    }
    var c = containerRef.current;
    if (c && c.requestFullscreen) {
      var pr = c.requestFullscreen();
      if (pr && pr.then) pr.then(function() {
        tryLockLandscape();
      }).catch(function() {
      });
      else tryLockLandscape();
    } else if (c && c.webkitRequestFullscreen) {
      ;
      c.webkitRequestFullscreen();
      tryLockLandscape();
    } else {
      setFakeFs(true);
      tryLockLandscape();
    }
  }
  function handleQualitySelect(q) {
    setSelectedQuality(q);
    selectedQualityRef.current = q;
    applyQuality(q);
    mismatchSinceRef.current = 0;
    hardReloadCountRef.current = 0;
    var target = q === "top" ? highestAvailable(playerRef.current) : q;
    if (target && target !== "auto") {
      hardReloadStream(target);
      setTimeout(function() {
        if (selectedQualityRef.current === q) applyQuality(q);
      }, 900);
    }
    lastQualityApplyRef.current = Date.now();
    setShowQualityMenu(false);
  }
  var fsActive = isFullscreen || fakeFs;
  var progressPercent = duration > 0 ? currentTime / duration * 100 : 0;
  var menuLevels = qualityLevels.slice().sort(function(a, b) {
    return (Q_RANK[b] || 0) - (Q_RANK[a] || 0);
  });
  var stageStyle = null;
  if (rotated && vp.w > 0 && vp.h > 0) {
    stageStyle = {
      width: vp.h + "px",
      height: vp.w + "px",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%) rotate(90deg)"
    };
  }
  return <div
    ref={containerRef}
    className={"select-none bg-black overflow-hidden " + (fsActive ? "fixed inset-0 z-[150]" : "relative w-full h-full")}
    onContextMenu={function(e) {
      e.preventDefault();
    }}
  >
      {
    /* ===== الستيج الدوّار — كل الطبقات جواه فالدوران يشمل الكل ===== */
  }
      <div
    className={rotated ? "absolute overflow-hidden" : "absolute inset-0 overflow-hidden"}
    style={stageStyle || void 0}
  >
      {
    /* YouTube player — الفيديو **كامل 100% من غير أي قص** (طلب المستر
       الصريح 2026: "الفيديو مش كامل إنت قاصص منه الأطراف — لازم يبان كله").
       الجودة (أهم حاجة): الـ iframe بيرندر **بمقاس الصندوق الحقيقي 100%**
       (مفيش transform scale خالص — مفيش تمديد بكسلات) والجودة بيتفرض عليها
       بالـ API (الحارس + loadVideoById).
       الحماية (طلب المستر: "اسم القناة والشير واللينك محدش يشوفهم ولا يدوس
       عليهم — غطّيهم بأي حاجة بس ما تقصش الفيديو"):
       • درع علوي دايمًا شغال (مش بس وقت الوقف) بيغطي عنوان الفيديو واسم
         قناة يوتيوب وزرار الشير — مستحيل يبانوا ولا حد يقدر يدوس عليهم.
       • باتش تحت يمين بيغطي لوجو/لينك "Watch on YouTube".
       • طبقة التقاط النقرات بتمنع أي ضغطة توصل لليوتيوب أصلًا. */
  }
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div ref={cropRef} className="absolute inset-0">
          <div
    ref={playerHostRef}
    style={{
      position: "absolute",
      top: "50%",
      left: "50%",
      width: hostDim.w + "px",
      height: hostDim.h + "px",
      transform: "translate(-50%, -50%) scale(" + hostScale + ")",
      transformOrigin: "center center"
    }}
  />
        </div>
        {
    /* درع علوي دايمًا — عنوان يوتيوب/اسم القناة/زرار الشير عمرهم ما يظهروا */
  }
        <div
    className="absolute top-0 left-0 right-0 pointer-events-none"
    style={{ height: "64px", background: "linear-gradient(to bottom, rgba(0,0,0,.94), rgba(0,0,0,.6) 55%, rgba(0,0,0,0))" }}
  />
        {
    /* باتش الركن العلوي (فوق يمين) — طلب المستر 2026-ز: علامة الشير
       و"Watch on YouTube" اللي بيوتيوب بيعرضهم فوق يمين وقت فتح/وقف
       الفيديو **متشالوش ولا حد يقدر يدوس عليهم** — متغطيين بباتش
       عليه ووترمارك (من غير أي قص للفيديو — طبقة فوق بس). ملاحظة:
       واجهة يوتيوب الداخلية LTR فالشير بيكون فوق يمين فعلًا. */
  }
        <div
    className="absolute pointer-events-none flex flex-col items-center justify-center gap-1"
    style={{ top: "6px", right: "8px", width: "216px", height: "56px", borderRadius: "10px", background: "rgba(0,0,0,0.72)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}
  >
          {
    /* علامة يوتيوب الشكلية (copy link + unlisted) — طلب المستر 2026-ص5:
       نفس الشكل اللي في منصة شعبان — **شكل بس من غير أي وظيفة**:
       الطبقة كلها pointer-events-none فمستحيل حد يدوس عليها أو تنسخ لينك */
  }
          <span className="flex items-center gap-2" style={{ color: "rgba(255,255,255,0.55)" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 17H7A5 5 0 0 1 7 7h2" />
              <path d="M15 7h2a5 5 0 1 1 0 10h-2" />
              <path d="M8 12h8" />
            </svg>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </span>
          <span style={{ color: "rgba(255,255,255,0.55)", fontSize: "10px", fontWeight: 800, letterSpacing: 0, direction: "rtl", whiteSpace: "nowrap" }}>🔒 محتوى محمي</span>
        </div>
        {
    /* باتش لوجو/لينك يوتيوب (تحت يمين) — بلور + تعتيم + ووترمارك مكانه */
  }
        <div
    className="absolute pointer-events-none flex items-center justify-center"
    style={{ bottom: "8px", right: "8px", width: "170px", height: "50px", borderRadius: "10px", background: "rgba(0,0,0,0.62)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}
  >
          <span style={{ color: "rgba(255,255,255,0.45)", fontSize: "9.5px", fontWeight: 800, letterSpacing: 0, direction: "rtl", whiteSpace: "nowrap" }}>🔒 محتوى محمي</span>
        </div>
      </div>

      {
    /* ملاحظة: شيلنا علامة "YouTube" المكتوبة خالص — طلب المستر الصريح:
       ممنوع كلمة يوتيوب أو اللوجو يبانوا. الكارت الطائر (الووترمارك)
       بيمر على الركن ده بانتظام وهو اللي بيغطي مكانه. */
  }

      {
    /* Click-catch overlay — blocks ALL interaction with the YouTube iframe */
  }
      <div
    className="absolute inset-0 z-20"
    onClick={function(e) {
      e.preventDefault();
      e.stopPropagation();
      handleVideoAreaClick();
    }}
    onTouchEnd={function(e) {
      e.preventDefault();
      e.stopPropagation();
      handleVideoAreaClick();
    }}
  />

      {
    /* زرار تفعيل الصوت — بيظهر بس لو التشغيل ابدأ صامت (احتياط المتصفحات
       اللي بترفض أول أمر تشغيل) — ضغطة واحدة بترجع الصوت */
  }
      {needsUnmute && started && <button
    type="button"
    aria-label="اضغط لتفعيل الصوت"
    className="absolute z-[70] left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full bg-black/80 border border-white/25 text-white text-xs sm:text-sm font-bold px-4 py-2.5 min-h-[44px] shadow-2xl"
    style={{ top: "38%" }}
    onClick={function(e) {
      e.preventDefault();
      e.stopPropagation();
      unmuteAudio();
    }}
    onTouchEnd={function(e) {
      e.preventDefault();
      e.stopPropagation();
      unmuteAudio();
    }}
  >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" /></svg>
          اضغط لتفعيل الصوت
        </button>}

      {
    /* PAUSED indicator — NO dark/blur cover (removed by request): the
       paused frame stays visible. Our big OPAQUE play button is pinned
       EXACTLY on the iframe's center — the same spot where YouTube draws
       its own big play button when paused — and is sized to fully cover
       it, so students see only ONE button, never two. */
  }
      {started && !playing && <div
    className="absolute left-0 right-0 z-30 flex justify-center -translate-y-1/2 pointer-events-none"
    style={{ top: fsActive ? "52%" : "50%" }}
  >
          <div className={"rounded-full bg-white flex items-center justify-center shadow-2xl " + (fsActive ? "w-24 h-24" : "w-20 h-20")}>
            <svg className={fsActive ? "h-10 w-10 text-gray-800" : "h-9 w-9 text-gray-800"} style={{ marginLeft: "4px" }} fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>}

      {
    /* Poster before first play AND after the video ends — our own look.
       IMPORTANT: this layer must be FULLY OPAQUE — before playback starts
       (and after it ends) YouTube paints its own chrome on the iframe
       (title bar, "Watch on YouTube", quality badge, control strip) and a
       translucent layer lets it bleed through.
       صورة الغلاف في النص: لو الفيديو ملهوش بوستر من الأدمن → **صورة الفيديو الحقيقية من يوتيوب**
       (طلب المستر 2026-و: صورة البرواز الدهبي ملهاش علاقة بالمنصة — اتشالت
       خالص وبقت favicon لمنصة مستر شريف). */
  }
      {!started && <div className="absolute inset-0 z-30 pointer-events-none">
          {
    /* شيب مدة الفيديو (طلب المستر 2026-د: "لما يتجاب يعرفوا الفيديو
       قد إيه") — ظاهر من أول لحظة قبل التشغيل فوق صورة الغلاف */
  }
          {duration > 0 && <div
    className="absolute top-3 left-3 z-10 flex items-center gap-1 rounded-lg bg-black/80 border border-white/15 px-2 py-1 text-white text-[11px] font-bold"
    dir="ltr"
  >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" strokeLinecap="round" /></svg>
              {fmtDur(duration)}
            </div>}
          {poster ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={poster} alt="فيديو الدرس" className="w-full h-full object-cover bg-black" draggable={false} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={"https://i.ytimg.com/vi/" + ytId + "/maxresdefault.jpg"}
      alt="فيديو الدرس"
      className="w-full h-full object-cover bg-black"
      draggable={false}
      onError={function(e) {
        var el = e.currentTarget;
        if (el.src.indexOf("maxresdefault") >= 0) {
          el.src = "https://i.ytimg.com/vi/" + ytId + "/hqdefault.jpg";
        } else {
          el.style.visibility = "hidden";
        }
      }}
    />
  )}
          <div className="absolute inset-0 bg-black/30">
            <div
    className="absolute left-0 right-0 flex justify-center -translate-y-1/2"
    style={{ top: fsActive ? "52%" : "50%" }}
  >
              <div className={"rounded-full bg-white flex items-center justify-center shadow-2xl " + (fsActive ? "w-24 h-24" : "w-20 h-20")}>
                {!ready ? <svg className={fsActive ? "h-9 w-9 animate-spin text-gray-800" : "h-8 w-8 animate-spin text-gray-800"} viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                  </svg> : <svg className={fsActive ? "h-10 w-10 text-gray-800" : "h-9 w-9 text-gray-800"} style={{ marginLeft: "4px" }} fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>}
              </div>
            </div>
          </div>
        </div>}

      {
    /* Custom controls bar — same style as the gallery modal player */
  }
      <div
    className={"absolute bottom-0 left-0 right-0 z-40 transition-opacity duration-300 " + (showControls || !playing ? "opacity-100" : "opacity-0 pointer-events-none")}
    onClick={function(e) {
      e.stopPropagation();
    }}
    onTouchEnd={function(e) {
      e.stopPropagation();
    }}
  >
        {
    /* Quality menu (opens above the gear button) */
  }
        {showQualityMenu && <div
    className="absolute bottom-full right-2 mb-3 min-w-[130px] rounded-xl bg-black/90 backdrop-blur-sm border border-white/10 py-1.5 shadow-2xl"
    role="menu"
    aria-label="جودة الفيديو"
  >
            <p className="px-3 py-1 text-[10px] text-white/50 font-bold">جودة الفيديو</p>
            <button
    type="button"
    role="menuitem"
    className={"w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-white hover:bg-white/10 transition-colors min-h-[36px] " + (selectedQuality === "top" ? "text-primary font-bold" : "")}
    onClick={function(e) {
      e.preventDefault();
      e.stopPropagation();
      handleQualitySelect("top");
    }}
  >
              <span>عالية (الأعلى المتاح)</span>
              {selectedQuality === "top" && <Check className="w-4 h-4" />}
            </button>
            {
    /* (2026-د) خيار "تلقائي" اتنشال خالص بطلب المستر — هو اللي كان
       بيخلي الفيديو ينزل 360 على النت الضعيف */
  }
            {menuLevels.map(function(q) {
    var active = selectedQuality === q;
    return <button
      key={q}
      type="button"
      role="menuitem"
      className={"w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-white hover:bg-white/10 transition-colors min-h-[36px] " + (active ? "text-primary font-bold" : "")}
      onClick={function(e) {
        e.preventDefault();
        e.stopPropagation();
        handleQualitySelect(q);
      }}
    >
                  <span dir="ltr">{qualityLabel(q)}</span>
                  {active && <Check className="w-4 h-4" />}
                </button>;
  })}
            {
    /* ملاحظة صادقة: لو أعلى جودة في المصدر ضعيفة (الملف الأصلي على
       يوتيوب مرفوع بجودة ضعيفة) — مفيش مشغل يقدر يتحايل على ده */
  }
            {qualityLevels.length > 0 && ["large", "medium", "small", "tiny"].indexOf(qualityLevels[0]) >= 0 && <p className="px-3 pt-1.5 pb-1 text-[10px] leading-relaxed text-amber-300/90 border-t border-white/10 mt-1">
                أعلى جودة متاحة في الفيديو ده: {qualityLabel(qualityLevels[0])} — دي حدود الملف الأصلي على يوتيوب
              </p>}
          </div>}

        {
    /* ===== شريط التحكم الكامل (طلب المستر 2026-ص5) — الطالب يقدر يسحب
       الشريط بإصبعه أو بالماوس ويشوف الوقت في فقاعة معاينة وهو بيسحب
       ويرجّع أو يجري زي يوتيوب بالظبط. مساحة اللمس مكبّرة (8px فوق وتحت)
       + المقبض بيكبر أثناء السحب. النسبة المحفوظة cumulative (أعلى ثانية
       وصلها) — الرجوع للور مش بينزل نسبة الطالب أبدًا. ===== */
  }
        <div
    ref={progressRef}
    className="relative w-full cursor-pointer py-2 -my-2"
    style={{ touchAction: "none" }}
    onPointerDown={handleSeekPointerDown}
    onPointerMove={handleSeekPointerMove}
    onPointerUp={handleSeekPointerUp}
    onPointerCancel={handleSeekPointerUp}
  >
          <div className="relative h-[5px] w-full rounded-full bg-white/30">
            <div className="absolute top-0 left-0 h-full rounded-full bg-white/40 pointer-events-none" style={{ width: buffered + "%" }} />
            <div className="absolute top-0 left-0 h-full rounded-full bg-primary pointer-events-none" style={{ width: progressPercent + "%" }} />
            <div
    className={"absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-primary shadow-lg pointer-events-none " + (scrubbing ? "w-4 h-4" : "w-3 h-3")}
    style={{ left: progressPercent + "%" }}
  />
          </div>
          {scrubbing && scrubTime !== null && <div
    className="absolute bottom-full mb-2 -translate-x-1/2 rounded-md bg-black/90 border border-white/15 px-2 py-0.5 text-[11px] font-bold text-white pointer-events-none"
    style={{ left: progressPercent + "%", direction: "ltr" }}
  >
              {formatTime(scrubTime)}
            </div>}
        </div>
        {
    /* 2026-و23 — تصغير الشريط لطلب المستر الحرفي: «عاوزك تصغره لي شوية،
       يكون واصل لأول الـ watermark اللي هي تحت، ما يعديهاش» —
       الشريط بقى 60px (4 تقدم + 16 فراغ + 40 زرار) والووترمارك السفلية
       واقفة بالظبط على حدّه العلوي (bottom: 60 في VideoWatermark) */
  }
        <div className="flex items-center gap-1 px-4 py-2 bg-gradient-to-t from-black/80 to-transparent">
          <button
    type="button"
    aria-label={playing ? "\u0625\u064A\u0642\u0627\u0641 \u0645\u0624\u0642\u062A" : "\u062A\u0634\u063A\u064A\u0644"}
    className="w-10 h-10 flex items-center justify-center text-white hover:text-primary transition-colors shrink-0"
    onClick={function(e) {
      e.preventDefault();
      e.stopPropagation();
      togglePlay();
    }}
    onTouchEnd={function(e) {
      e.preventDefault();
      e.stopPropagation();
      togglePlay();
    }}
  >
            {playing ? <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg> : <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
          </button>
          {
    /* ±10 ثواني — تقديم وترجيع بضغطة واحدة (طلب المستر 2026-ص5):
       الطالب يقدر يجري الفيديو أو يرجّعه بسهولة من الكنترولز */
  }
          <button
    type="button"
    aria-label="رجوع 10 ثواني"
    className="w-10 h-10 flex items-center justify-center text-white hover:text-primary transition-colors shrink-0"
    onClick={function(e) {
      e.preventDefault();
      e.stopPropagation();
      skipSeconds(-10);
    }}
    onTouchEnd={function(e) {
      e.preventDefault();
      e.stopPropagation();
      skipSeconds(-10);
    }}
  >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <text x="12.5" y="15.5" fontSize="7.5" textAnchor="middle" fill="currentColor" stroke="none" fontWeight="bold">10</text>
            </svg>
          </button>
          <button
    type="button"
    aria-label="تقديم 10 ثواني"
    className="w-10 h-10 flex items-center justify-center text-white hover:text-primary transition-colors shrink-0"
    onClick={function(e) {
      e.preventDefault();
      e.stopPropagation();
      skipSeconds(10);
    }}
    onTouchEnd={function(e) {
      e.preventDefault();
      e.stopPropagation();
      skipSeconds(10);
    }}
  >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
              <text x="11.5" y="15.5" fontSize="7.5" textAnchor="middle" fill="currentColor" stroke="none" fontWeight="bold">10</text>
            </svg>
          </button>
          <span className="text-white text-sm tabular-nums" dir="ltr">{formatTime(scrubbing && scrubTime !== null ? scrubTime : currentTime)} / {formatTime(duration)}</span>
          <div className="ml-auto flex items-center gap-1">
            {
    /* Settings — video quality */
  }
            <div className="relative">
              <button
    type="button"
    aria-label="إعدادات جودة الفيديو"
    aria-haspopup="menu"
    aria-expanded={showQualityMenu}
    className={"h-10 min-w-[44px] px-1 flex items-center justify-center gap-1 text-white hover:text-primary transition-colors shrink-0 " + (selectedQuality !== "auto" || showQualityMenu ? "text-primary" : "")}
    onClick={function(e) {
      e.preventDefault();
      e.stopPropagation();
      setShowQualityMenu(function(v) {
        return !v;
      });
    }}
    onTouchEnd={function(e) {
      e.preventDefault();
      e.stopPropagation();
      setShowQualityMenu(function(v) {
        return !v;
      });
    }}
  >
                <Settings className={"w-5 h-5 transition-transform " + (showQualityMenu ? "rotate-90" : "")} />
                {
    /* عرض الجودة: **الرقم الحقيقي الحي** من getPlaybackQuality —
       مفيش أي رقم ورقي (طلب المستر: "بتتغير كتابيا بس") */
  }
                <span className="text-[10px] font-bold" dir="ltr">{qualityLabel(actualQuality || selectedQuality)}</span>
              </button>
            </div>
            {
    /* الترجمة (CC) — جنب زرار الجودة بالظبط (طلب المستر الحرفي 2026-م):
       الضغطة بتفتح/تقفل الكابشن — والافتراضي متقفل تمامًا */
  }
            <button
    type="button"
    aria-label="الترجمة (CC)"
    aria-pressed={captionsOn}
    className={"h-10 min-w-[44px] px-1.5 flex items-center justify-center rounded-md border text-[11px] font-black tracking-wide transition-colors shrink-0 " + (captionsOn ? "border-primary/60 bg-primary/15 text-primary" : "border-white/25 bg-white/10 text-white hover:text-primary")}
    onClick={function(e) {
      e.preventDefault();
      e.stopPropagation();
      toggleCaptions();
    }}
    onTouchEnd={function(e) {
      e.preventDefault();
      e.stopPropagation();
      toggleCaptions();
    }}
  >
              CC
            </button>
            <button
    type="button"
    aria-label={fsActive ? "\u062E\u0631\u0648\u062C \u0645\u0646 \u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629" : "\u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629"}
    className="w-10 h-10 flex items-center justify-center text-white hover:text-primary transition-colors shrink-0"
    onClick={function(e) {
      e.preventDefault();
      e.stopPropagation();
      handleFullscreen(e);
    }}
    onTouchEnd={function(e) {
      e.preventDefault();
      e.stopPropagation();
      handleFullscreen(e);
    }}
  >
              {fsActive ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {
    /* ووترمارك الطالب — جوه عنصر الـ fullscreen نفسه عشان تفضل ظاهرة
       في ملء الشاشة (دي كانت المشكلة: كانت بره الكونتينر فبتختفي) */
  }
      <VideoWatermark name={studentName} phone={studentPhone} />
      </div>

      {
    /* رسالة المنع (كليك يمين/اختصارات) — فوق كل حاجة وخارج الستيج الدوّار */
  }
      {recMsg && <div
    role="alert"
    className="fixed top-4 left-1/2 -translate-x-1/2 z-[300] rounded-xl bg-black/90 border border-red-400/40 text-white text-sm font-bold px-5 py-3 shadow-2xl pointer-events-none"
    style={{ direction: "rtl", whiteSpace: "nowrap" }}
  >
          {recMsg}
        </div>}
    </div>;
}
export function ProtectedYouTubeModal({
  ytId,
  title,
  poster,
  videoId,
  studentId,
  studentName,
  studentPhone,
  onWatch,
  onClose
}) {
  useEffect(function() {
    var onKey = function(e) {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    var prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return function() {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);
  return <div
    className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4"
    onClick={onClose}
    onContextMenu={function(e) {
      e.preventDefault();
    }}
  >
      {
    /* close button — fixed top-right, same as gallery modal */
  }
      <button
    type="button"
    aria-label="إغلاق"
    className="fixed top-4 right-4 z-[200] min-h-[48px] min-w-[48px] rounded-full bg-white/20 hover:bg-white/30 active:bg-white/40 backdrop-blur-sm flex items-center justify-center text-white transition-colors"
    onClick={function(e) {
      e.stopPropagation();
      onClose();
    }}
    onTouchEnd={function(e) {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }}
  >
        <X className="h-6 w-6" />
      </button>

      <div className="relative w-full max-w-5xl aspect-video" onClick={function(e) {
    e.stopPropagation();
  }}>
        <ProtectedYouTubePlayer
    ytId={ytId}
    poster={poster}
    videoId={videoId}
    studentId={studentId}
    studentName={studentName}
    studentPhone={studentPhone}
    onWatch={onWatch}
    autoplay
  />
        {title && <div className="absolute -bottom-8 left-0 right-0 text-center pointer-events-none">
            <p className="text-white/80 text-xs truncate px-4">{title}</p>
          </div>}
      </div>
    </div>;
}
