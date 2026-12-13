"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ArrowUpToLine, CalendarClock, CalendarPlus, ChevronDown, ChevronUp, Clock, GraduationCap, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { gradesFromConfig, useAppStore } from "@/stores/app-store";
const DEFAULT_SCHEDULE = [
  {
    day: "\u0627\u0644\u0633\u0628\u062A",
    slots: [
      { time: "10:00 \u0635\u0628\u0627\u062D\u064B\u0627", grade: "\u0627\u0644\u0635\u0641 \u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A" },
      { time: "12:00 \u0638\u0647\u0631\u064B\u0627", grade: "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A" }
    ]
  },
  {
    day: "\u0627\u0644\u0623\u062D\u062F",
    slots: [
      { time: "2:00 \u0638\u0647\u0631\u064B\u0627", grade: "\u0627\u0644\u0635\u0641 \u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A" }
    ]
  },
  {
    day: "\u0627\u0644\u0625\u062B\u0646\u064A\u0646",
    slots: [
      { time: "2:00 \u0638\u0647\u0631\u064B\u0627", grade: "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A" }
    ]
  },
  {
    day: "\u0627\u0644\u062B\u0644\u0627\u062B\u0627\u0621",
    slots: [
      { time: "2:00 \u0638\u0647\u0631\u064B\u0627", grade: "\u0627\u0644\u0635\u0641 \u0627\u0644\u0633\u0627\u062F\u0633 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A" },
      { time: "3:30 \u0639\u0635\u0631\u064B\u0627", grade: "\u062A\u0627\u0644\u062A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A" }
    ]
  },
  {
    day: "\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621",
    slots: [
      { time: "2:00 \u0638\u0647\u0631\u064B\u0627", grade: "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A" },
      { time: "4:00 \u0639\u0635\u0631\u064B\u0627", grade: "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A" }
    ]
  },
  {
    day: "\u0627\u0644\u062E\u0645\u064A\u0633",
    slots: [
      { time: "2:00 \u0638\u0647\u0631\u064B\u0627", grade: "\u062A\u0627\u0646\u064A\u0629 \u0625\u0639\u062F\u0627\u062F\u064A" },
      { time: "4:00 \u0639\u0635\u0631\u064B\u0627", grade: "\u0623\u0648\u0644\u0649 \u0625\u0639\u062F\u0627\u062F\u064A" },
      { time: "5:30 \u0645\u0633\u0627\u0621\u064B", grade: "\u0623\u0648\u0644\u0649 \u0628\u0643\u0627\u0644\u0648\u0631\u064A\u0627" }
    ]
  }
];
const ARABIC_DAYS = ["\u0627\u0644\u0633\u0628\u062A", "\u0627\u0644\u0623\u062D\u062F", "\u0627\u0644\u0625\u062B\u0646\u064A\u0646", "\u0627\u0644\u062B\u0644\u0627\u062B\u0627\u0621", "\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621", "\u0627\u0644\u062E\u0645\u064A\u0633", "\u0627\u0644\u062C\u0645\u0639\u0629"];
function parseSchedule(siteConfig) {
  try {
    var raw = siteConfig ? siteConfig.schedule_data : null;
    if (typeof raw === "string" && raw.trim() !== "") {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        var out = [];
        for (var i = 0; i < parsed.length; i++) {
          var d = parsed[i] || {};
          var slots = [];
          if (Array.isArray(d.slots)) {
            for (var s = 0; s < d.slots.length; s++) {
              var sl = d.slots[s] || {};
              slots.push({ time: String(sl.time || ""), grade: String(sl.grade || "") });
            }
          }
          out.push({ day: String(d.day || ""), slots });
        }
        return out;
      }
    }
  } catch (e) {
  }
  return DEFAULT_SCHEDULE.map(function(d2) {
    return { day: d2.day, slots: d2.slots.map(function(s2) {
      return { time: s2.time, grade: s2.grade };
    }) };
  });
}
function detectRenames(originals, current) {
  var renames = [];
  var originalArs = {};
  for (var z = 0; z < originals.length; z++) originalArs[(originals[z].ar || "").trim()] = true;
  var currentArs = {};
  for (var c = 0; c < current.length; c++) currentArs[(current[c].ar || "").trim()] = true;
  for (var i = 0; i < current.length; i++) {
    var nu = current[i];
    var newAr = (nu.ar || "").trim();
    if (!newAr) continue;
    if (originalArs[newAr]) continue;
    var oldMatch = null;
    for (var j = 0; j < originals.length; j++) {
      var ol = originals[j];
      var sameShort = nu.short.trim() !== "" && ol.short === nu.short.trim();
      var sameEn = nu.en.trim() !== "" && ol.en === nu.en.trim();
      if (sameShort || sameEn) {
        oldMatch = ol;
        break;
      }
    }
    if (!oldMatch && originals.length === current.length && i < originals.length) {
      var posOld = originals[i];
      if ((posOld.ar || "").trim() && !currentArs[(posOld.ar || "").trim()]) oldMatch = posOld;
    }
    var oldAr = oldMatch ? (oldMatch.ar || "").trim() : "";
    if (oldAr && oldAr !== newAr) {
      var dup = false;
      for (var k = 0; k < renames.length; k++) {
        if (renames[k].from === oldAr && renames[k].to === newAr) {
          dup = true;
          break;
        }
      }
      if (!dup) renames.push({ from: oldAr, to: newAr });
    }
  }
  return renames;
}
export function GradesSchedulePanel() {
  var siteConfig = useAppStore(function(s) {
    return s.siteConfig;
  });
  var configLoaded = useAppStore(function(s) {
    return s.configLoaded;
  });
  var adminId = useAppStore(function(s) {
    return s.currentAdmin?.id || "";
  });
  var [grades, setGrades] = useState(function() {
    return gradesFromConfig(siteConfig);
  });
  var [originalGrades, setOriginalGrades] = useState(function() {
    return gradesFromConfig(siteConfig);
  });
  var [savingGrades, setSavingGrades] = useState(false);
  var gradesDirtyRef = useRef(false);
  var [schedule, setSchedule] = useState(function() {
    return parseSchedule(siteConfig);
  });
  var [savingSchedule, setSavingSchedule] = useState(false);
  var scheduleDirtyRef = useRef(false);
  var [configFetchStarted, setConfigFetchStarted] = useState(false);
  useEffect(function() {
    if (configLoaded || configFetchStarted) return;
    setConfigFetchStarted(true);
    fetch("/api/config?fresh=" + Date.now()).then(function(r) {
      return r.json();
    }).then(function(data) {
      useAppStore.getState().setSiteConfig(data || {});
      useAppStore.getState().setConfigLoaded(true);
    }).catch(function() {
    });
  }, [configLoaded, configFetchStarted]);
  var hydratedRef = useRef(false);
  useEffect(function() {
    if (hydratedRef.current) return;
    if (!configLoaded && !siteConfig.grades_data && !siteConfig.schedule_data) return;
    hydratedRef.current = true;
    if (!gradesDirtyRef.current) {
      var items = gradesFromConfig(siteConfig);
      setGrades(items);
      setOriginalGrades(items);
    }
    if (!scheduleDirtyRef.current) setSchedule(parseSchedule(siteConfig));
  }, [configLoaded, siteConfig]);
  function updateGrade(idx, patch) {
    gradesDirtyRef.current = true;
    setGrades(function(prev) {
      var next = prev.slice();
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  }
  function addGrade() {
    gradesDirtyRef.current = true;
    setGrades(function(prev) {
      return prev.concat([{ ar: "", en: "", emoji: "\u{1F393}", short: "" }]);
    });
  }
  function addGradeAtTop() {
    gradesDirtyRef.current = true;
    setGrades(function(prev) {
      return [{ ar: "", en: "", emoji: "\u{1F393}", short: "" }].concat(prev);
    });
  }
  function moveGrade(idx, dir) {
    gradesDirtyRef.current = true;
    setGrades(function(prev) {
      var j = idx + dir;
      if (j < 0 || j >= prev.length) return prev;
      var next = prev.slice();
      var tmp = next[idx];
      next[idx] = next[j];
      next[j] = tmp;
      return next;
    });
  }
  function removeGrade(idx) {
    gradesDirtyRef.current = true;
    setGrades(function(prev) {
      return prev.filter(function(_, i) {
        return i !== idx;
      });
    });
  }
  async function saveGrades() {
    for (var i = 0; i < grades.length; i++) {
      if (!grades[i].ar.trim()) {
        toast.error("\u0627\u0644\u0635\u0641 \u0631\u0642\u0645 " + (i + 1) + " \u0646\u0627\u0642\u0635 \u0627\u0633\u0645\u0647 \u0628\u0627\u0644\u0639\u0631\u0628\u064A \u2014 \u0627\u0643\u062A\u0628 \u0627\u0644\u0627\u0633\u0645 \u0623\u0648 \u0627\u062D\u0630\u0641 \u0627\u0644\u0635\u0641");
        return;
      }
      for (var j = i + 1; j < grades.length; j++) {
        if (grades[i].ar.trim() === grades[j].ar.trim()) {
          toast.error("\u0641\u064A\u0647 \u0635\u0641\u064A\u0646 \u0628\u0646\u0641\u0633 \u0627\u0644\u0627\u0633\u0645: " + grades[i].ar.trim() + " \u2014 \u0644\u0627\u0632\u0645 \u0643\u0644 \u0635\u0641 \u0644\u064A\u0647 \u0627\u0633\u0645 \u0645\u062E\u062A\u0644\u0641");
          return;
        }
      }
    }
    var renames = detectRenames(originalGrades, grades);
    setSavingGrades(true);
    try {
      var value = JSON.stringify(grades.map(function(g) {
        return { ar: g.ar.trim(), en: g.en.trim(), emoji: g.emoji.trim(), short: g.short.trim() };
      }));
      var res = await fetch("/api/site-config?adminId=" + encodeURIComponent(adminId), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "grades_data", value })
      });
      if (!res.ok) throw new Error("save failed");
      var st = useAppStore.getState();
      st.setSiteConfig({ ...st.siteConfig, grades_data: value });
      setOriginalGrades(grades.map(function(g) {
        return { ...g };
      }));
      gradesDirtyRef.current = false;
      toast.success("\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u0635\u0641\u0648\u0641 \u0627\u0644\u062F\u0631\u0627\u0633\u064A\u0629 | Grades saved");
      if (renames.length > 0) {
        try {
          var rr = await fetch("/api/grades/apply-rename", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ renames })
          });
          if (rr.ok) {
            toast.success("\u0627\u0633\u0645 \u0627\u0644\u0635\u0641 \u0627\u062A\u062D\u062F\u064A\u062B \u0639\u0646\u062F \u0643\u0644 \u0627\u0644\u0637\u0644\u0627\u0628 \u0648\u0627\u0644\u0648\u0627\u062C\u0628\u0627\u062A", {
              description: renames.map(function(r) {
                return r.from + " \u2190 " + r.to;
              }).join(" | ")
            });
          } else {
            toast.error("\u0627\u0644\u0635\u0641\u0648\u0641 \u0627\u062A\u062D\u0641\u0638\u062A \u0644\u0643\u0646 \u0646\u0634\u0631 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u062A\u0633\u0645\u064A\u0629 \u0641\u0634\u0644 \u2014 \u062C\u0631\u0628 \u0627\u062D\u0641\u0638 \u062A\u0627\u0646\u064A");
          }
        } catch (e) {
          toast.error("\u0627\u0644\u0635\u0641\u0648\u0641 \u0627\u062A\u062D\u0641\u0638\u062A \u0644\u0643\u0646 \u0646\u0634\u0631 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u062A\u0633\u0645\u064A\u0629 \u0641\u0634\u0644 \u2014 \u062C\u0631\u0628 \u0627\u062D\u0641\u0638 \u062A\u0627\u0646\u064A");
        }
      }
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0635\u0641\u0648\u0641");
    }
    setSavingGrades(false);
  }
  function updateDay(idx, day) {
    scheduleDirtyRef.current = true;
    setSchedule(function(prev) {
      return prev.map(function(d, i) {
        return i === idx ? { ...d, day } : d;
      });
    });
  }
  function removeDay(idx) {
    scheduleDirtyRef.current = true;
    setSchedule(function(prev) {
      return prev.filter(function(_, i) {
        return i !== idx;
      });
    });
  }
  function addDay() {
    scheduleDirtyRef.current = true;
    setSchedule(function(prev) {
      var used = {};
      for (var i = 0; i < prev.length; i++) used[prev[i].day] = true;
      var day = "";
      for (var j = 0; j < ARABIC_DAYS.length; j++) {
        if (!used[ARABIC_DAYS[j]]) {
          day = ARABIC_DAYS[j];
          break;
        }
      }
      if (!day) day = ARABIC_DAYS[prev.length % ARABIC_DAYS.length];
      return prev.concat([{ day, slots: [{ time: "", grade: "" }] }]);
    });
  }
  function updateSlot(dayIdx, slotIdx, patch) {
    scheduleDirtyRef.current = true;
    setSchedule(function(prev) {
      return prev.map(function(d, i) {
        if (i !== dayIdx) return d;
        var slots = d.slots.slice();
        slots[slotIdx] = { ...slots[slotIdx], ...patch };
        return { ...d, slots };
      });
    });
  }
  function addSlot(dayIdx) {
    scheduleDirtyRef.current = true;
    setSchedule(function(prev) {
      return prev.map(function(d, i) {
        return i === dayIdx ? { ...d, slots: d.slots.concat([{ time: "", grade: "" }]) } : d;
      });
    });
  }
  function removeSlot(dayIdx, slotIdx) {
    scheduleDirtyRef.current = true;
    setSchedule(function(prev) {
      return prev.map(function(d, i) {
        if (i !== dayIdx) return d;
        return { ...d, slots: d.slots.filter(function(_, si) {
          return si !== slotIdx;
        }) };
      });
    });
  }
  var slotGradeOptions = grades.filter(function(g) {
    return g.ar.trim() !== "";
  });
  var knownGrades = {};
  for (var gIdx = 0; gIdx < slotGradeOptions.length; gIdx++) knownGrades[slotGradeOptions[gIdx].ar] = true;
  var extraOptions = [];
  for (var dIdx = 0; dIdx < schedule.length; dIdx++) {
    var daySlots = schedule[dIdx].slots;
    for (var sIdx = 0; sIdx < daySlots.length; sIdx++) {
      var gr = daySlots[sIdx].grade.trim();
      if (gr && !knownGrades[gr]) {
        knownGrades[gr] = true;
        extraOptions.push({ ar: gr, en: "", emoji: "", short: "" });
      }
    }
  }
  slotGradeOptions = slotGradeOptions.concat(extraOptions);
  async function saveSchedule() {
    for (var i = 0; i < schedule.length; i++) {
      if (!schedule[i].day.trim()) {
        toast.error("\u0641\u064A\u0647 \u064A\u0648\u0645 \u0645\u0646 \u063A\u064A\u0631 \u0627\u0633\u0645 \u2014 \u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u064A\u0648\u0645 \u0645\u0646 \u0627\u0644\u0642\u0627\u064A\u0645\u0629 \u0623\u0648 \u0627\u062D\u0630\u0641 \u0627\u0644\u0643\u0627\u0631\u062A");
        return;
      }
      for (var j = 0; j < schedule[i].slots.length; j++) {
        if (!schedule[i].slots[j].grade.trim()) {
          toast.error("\u0641\u064A \u062D\u0635\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0635\u0641 \u0641\u064A \u064A\u0648\u0645 " + schedule[i].day + " \u2014 \u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0635\u0641 \u0623\u0648 \u0627\u062D\u0630\u0641 \u0627\u0644\u062D\u0635\u0629");
          return;
        }
      }
    }
    setSavingSchedule(true);
    try {
      var value = JSON.stringify(schedule.map(function(d) {
        return {
          day: d.day,
          slots: d.slots.map(function(s) {
            return { time: s.time.trim(), grade: s.grade.trim() };
          })
        };
      }));
      var res = await fetch("/api/site-config?adminId=" + encodeURIComponent(adminId), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "schedule_data", value })
      });
      if (!res.ok) throw new Error("save failed");
      var st = useAppStore.getState();
      st.setSiteConfig({ ...st.siteConfig, schedule_data: value });
      scheduleDirtyRef.current = false;
      toast.success("\u062A\u0645 \u062D\u0641\u0638 \u0645\u0648\u0627\u0639\u064A\u062F \u0627\u0644\u0633\u0646\u062A\u0631 | Schedule saved");
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062D\u0641\u0638 \u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F");
    }
    setSavingSchedule(false);
  }
  return <div className="space-y-6">
      {
    /* ================= القسم أ: الصفوف الدراسية ================= */
  }
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5" />
              الصفوف الدراسية | Grades
            </span>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className="min-h-[36px]" onClick={addGradeAtTop} title="الصف الجديد يظهر أول القايمة في كل المنصة">
                <ArrowUpToLine className="h-4 w-4 ml-1" />إضافة صف في الأول
              </Button>
              <Button variant="outline" size="sm" className="min-h-[36px]" onClick={addGrade}>
                <Plus className="h-4 w-4 ml-1" />إضافة صف
              </Button>
              <Button size="sm" className="min-h-[36px]" onClick={saveGrades} disabled={savingGrades}>
                {savingGrades ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {savingGrades ? "\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638..." : "\u062D\u0641\u0638 \u0627\u0644\u0635\u0641\u0648\u0641"}
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground leading-relaxed">
            الإيموجي بيظهر جنب اسم الصف في كل المنصة. لو غيرت اسم صف بالعربي واحفظت،
            الاسم الجديد بيتنشر تلقائيًا على كل الطلاب والفيديوهات والواجبات والامتحانات.
            استخدم سهمي ▲▼ للترتيب — الترتيب في اللوحة هو نفسه الترتيب في كل المنصة.
          </p>
          {grades.map(function(g, idx) {
    return <div
      key={idx}
      className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-muted/20 p-2.5"
    >
                <Input
      value={g.emoji}
      onChange={function(e) {
        updateGrade(idx, { emoji: e.target.value });
      }}
      placeholder="6️⃣"
      maxLength={4}
      title="إيموجي الصف — اللي بيظهر جنب اسم الصف"
      className="w-14 text-center text-lg px-1 min-h-[38px]"
    />
                <Input
      value={g.ar}
      onChange={function(e) {
        updateGrade(idx, { ar: e.target.value });
      }}
      placeholder="الاسم بالعربي"
      className="flex-1 min-w-[150px] min-h-[38px]"
    />
                <Input
      value={g.en}
      onChange={function(e) {
        updateGrade(idx, { en: e.target.value });
      }}
      placeholder="English name"
      dir="ltr"
      className="flex-1 min-w-[120px] min-h-[38px]"
    />
                <Input
      value={g.short}
      onChange={function(e) {
        updateGrade(idx, { short: e.target.value });
      }}
      placeholder="G6"
      dir="ltr"
      title="الكود القصير"
      className="w-20 min-h-[38px]"
    />
                <Button
      variant="ghost"
      size="icon"
      className="h-9 w-9 shrink-0 text-muted-foreground hover:bg-muted"
      onClick={function() {
        moveGrade(idx, -1);
      }}
      disabled={idx === 0}
      title="تحريك الصف لفوق"
    >
                  <ChevronUp className="h-4 w-4" />
                </Button>
                <Button
      variant="ghost"
      size="icon"
      className="h-9 w-9 shrink-0 text-muted-foreground hover:bg-muted"
      onClick={function() {
        moveGrade(idx, 1);
      }}
      disabled={idx === grades.length - 1}
      title="تحريك الصف لتحت"
    >
                  <ChevronDown className="h-4 w-4" />
                </Button>
                <Button
      variant="ghost"
      size="icon"
      className="h-9 w-9 shrink-0 text-red-600 hover:bg-red-500/10 hover:text-red-700"
      onClick={function() {
        removeGrade(idx);
      }}
      title="حذف الصف"
    >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>;
  })}
          {grades.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">
              مفيش صفوف — اضغط «إضافة صف» وابدأ القايمة
            </p>}
        </CardContent>
      </Card>

      {
    /* ================= القسم ب: مواعيد السنتر ================= */
  }
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5" />
              مواعيد السنتر | Center Schedule
            </span>
            <Button size="sm" className="min-h-[36px]" onClick={saveSchedule} disabled={savingSchedule}>
              {savingSchedule ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {savingSchedule ? "\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638..." : "\u062D\u0641\u0638 \u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F"}
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground leading-relaxed">
            نفس الجدول ده بيظهر للطلاب في صفحة «مواعيد السنتر». تقدر تزوّد يوم أو تحذف يوم،
            وتزوّد حصة أو تحذف حصة في أي يوم — واختار الصف من قايمة الصفوف اللي فوق.
          </p>
          {schedule.length === 0 && <p className="text-xs text-muted-foreground text-center py-2">
              مفيش مواعيد محفوظة لسه — ابدأ بإضافة يوم
            </p>}
          <div className="grid gap-4 md:grid-cols-2">
            {schedule.map(function(day, dayIdx) {
    var dayOptions = ARABIC_DAYS.indexOf(day.day) !== -1 ? ARABIC_DAYS : [day.day].concat(ARABIC_DAYS);
    return <div key={dayIdx} className="rounded-xl border border-border/60 bg-muted/20 p-3 space-y-3">
                  {
      /* اسم اليوم + حذف اليوم */
    }
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-primary shrink-0" />
                    <select
      value={day.day}
      onChange={function(e) {
        updateDay(dayIdx, e.target.value);
      }}
      className="h-10 min-h-[38px] flex-1 rounded-md border border-input bg-transparent px-3 text-sm font-bold cursor-pointer"
    >
                      {dayOptions.map(function(d) {
      return <option key={d} value={d}>{d || "\u2014 \u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u064A\u0648\u0645 \u2014"}</option>;
    })}
                    </select>
                    <Button
      variant="ghost"
      size="icon"
      className="h-9 w-9 shrink-0 text-red-600 hover:bg-red-500/10 hover:text-red-700"
      onClick={function() {
        removeDay(dayIdx);
      }}
      title="حذف اليوم كله"
    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {
      /* حصص اليوم */
    }
                  <div className="space-y-2">
                    {day.slots.map(function(slot, slotIdx) {
      return <div
        key={slotIdx}
        className="flex flex-wrap items-center gap-2 rounded-lg border border-border/40 bg-card p-2"
      >
                          <Input
        value={slot.time}
        onChange={function(e) {
          updateSlot(dayIdx, slotIdx, { time: e.target.value });
        }}
        placeholder="10:00 صباحًا"
        className="flex-1 min-w-[125px] min-h-[38px] h-9"
      />
                          <select
        value={slot.grade}
        onChange={function(e) {
          updateSlot(dayIdx, slotIdx, { grade: e.target.value });
        }}
        className="h-9 min-h-[38px] flex-1 min-w-[135px] rounded-md border border-input bg-transparent px-2 text-sm cursor-pointer"
      >
                            <option value="">اختر الصف</option>
                            {slotGradeOptions.map(function(g) {
        return <option key={g.ar} value={g.ar}>{(g.emoji ? g.emoji + " " : "") + g.ar}</option>;
      })}
                          </select>
                          <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 shrink-0 text-red-600 hover:bg-red-500/10 hover:text-red-700"
        onClick={function() {
          removeSlot(dayIdx, slotIdx);
        }}
        title="حذف الحصة"
      >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>;
    })}
                    {day.slots.length === 0 && <p className="text-xs text-muted-foreground text-center py-1">مفيش حصص في اليوم ده</p>}
                    <Button
      variant="outline"
      size="sm"
      className="min-h-[36px] w-full border-dashed"
      onClick={function() {
        addSlot(dayIdx);
      }}
    >
                      <Plus className="h-4 w-4 ml-1" />حصة في اليوم ده
                    </Button>
                  </div>
                </div>;
  })}
          </div>

          <Button variant="outline" className="min-h-[38px] w-full border-dashed" onClick={addDay}>
            <CalendarPlus className="h-4 w-4 ml-1" />إضافة يوم
          </Button>
        </CardContent>
      </Card>
    </div>;
}
