"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppStore } from "@/stores/app-store";
import { XpStreakModal } from "@/components/student/gamify/XpStreakModal";
import { getDeviceId, getDeviceCandidates } from "@/lib/device";
const ALLOWED_STATUS = ["approved", "paid", "active", ""];
function readLocalStudent() {
  try {
    var raw = localStorage.getItem("mg_student");
    if (!raw) return null;
    var s = JSON.parse(raw);
    if (!s || !s.id) return null;
    var status = String(s.status || "").toLowerCase();
    if (status && ALLOWED_STATUS.indexOf(status) === -1) return null;
    return { id: String(s.id), name: String(s.name || "") };
  } catch (e) {
    return null;
  }
}
export function LandingDailyQuestion() {
  var currentStudent = useAppStore(function(s) {
    return s.currentStudent;
  });
  var isAdminLoggedIn = useAppStore(function(s) {
    return s.isAdminLoggedIn;
  });
  const [queue, setQueue] = useState([]);
  const [activeId, setActiveId] = useState("");
  const queueRef = useRef([]);
  const activeIdRef = useRef("");
  const processedRef = useRef(/* @__PURE__ */ new Set());
  const loadedRef = useRef(false);
  var pickNext = useCallback(function(list, justProcessedId) {
    if (justProcessedId) processedRef.current.add(justProcessedId);
    for (var i = 0; i < list.length; i++) {
      if (!list[i].answeredToday && !processedRef.current.has(list[i].id)) return list[i].id;
    }
    for (var j = 0; j < list.length; j++) {
      if (!list[j].answeredToday) return list[j].id;
    }
    return "";
  }, []);
  var advance = useCallback(function() {
    var nextId = pickNext(queueRef.current, activeIdRef.current);
    activeIdRef.current = nextId;
    setActiveId(nextId);
  }, [pickNext]);
  useEffect(function() {
    if (currentStudent && currentStudent.id) return;
    if (loadedRef.current) return;
    loadedRef.current = true;
    var timer = setTimeout(async function() {
      try {
        var did = getDeviceId();
        var cands = getDeviceCandidates();
        var list = [];
        if (did || cands.length) {
          var qs = "deviceId=" + encodeURIComponent(did) + "&deviceIds=" + encodeURIComponent(JSON.stringify(cands));
          var res = await fetch("/api/students/remember?" + qs, { cache: "no-store" });
          if (res.ok) {
            var data = await res.json();
            var stus = Array.isArray(data && data.students) ? data.students : [];
            for (var i = 0; i < stus.length; i++) {
              var st = stus[i];
              if (!st || !st.id) continue;
              var stStatus = String(st.status || "").toLowerCase();
              if (stStatus && ALLOWED_STATUS.indexOf(stStatus) === -1) continue;
              list.push({ id: String(st.id), name: String(st.name || ""), answeredToday: false });
            }
          }
        }
        if (!list.length) {
          var local = readLocalStudent();
          if (local) list.push({ id: local.id, name: local.name, answeredToday: false });
        }
        if (!list.length) return;
        for (var k = 0; k < list.length; k++) {
          try {
            var r2 = await fetch("/api/gamify/xp-daily-quiz?studentId=" + encodeURIComponent(list[k].id), { cache: "no-store" });
            var d2 = await r2.json();
            list[k].answeredToday = !!(d2 && d2.streak && d2.streak.answeredToday);
          } catch (e2) {
            list[k].answeredToday = false;
          }
        }
        queueRef.current = list;
        setQueue(list);
        var firstId = pickNext(list, "");
        activeIdRef.current = firstId;
        setActiveId(firstId);
      } catch (e) {
      }
    }, 400);
    return function() {
      clearTimeout(timer);
    };
  }, [currentStudent, pickNext]);
  if (isAdminLoggedIn) return null;
  if (currentStudent && currentStudent.id) return null;
  if (!activeId) return null;
  var cur;
  for (var qi = 0; qi < queue.length; qi++) {
    if (queue[qi].id === activeId) {
      cur = queue[qi];
      break;
    }
  }
  if (!cur) return null;
  return <XpStreakModal
    key={cur.id}
    studentId={cur.id}
    studentName={cur.name}
    onSettled={advance}
  />;
}
export default LandingDailyQuestion;
