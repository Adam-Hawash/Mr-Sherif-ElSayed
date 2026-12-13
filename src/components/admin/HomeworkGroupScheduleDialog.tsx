// eslint-disable-next-line react-hooks/exhaustive-deps
"use client";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Check, Users, Clock } from "lucide-react";
import { toast } from "sonner";
import { useAppStore } from "@/stores/app-store";
function toLocalInputValue(iso) {
  try {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var pad = function(n) {
      return (n < 10 ? "0" : "") + n;
    };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  } catch (e) {
    return "";
  }
}
export function HomeworkGroupScheduleDialog({
  open,
  onOpenChange,
  homeworkId,
  homeworkTitle,
  onSaved
}) {
  const adminId = useAppStore(function(s) {
    return s.currentAdmin?.id || "";
  });
  const [groups, setGroups] = useState([]);
  const [plans, setPlans] = useState({});
  const [enabled, setEnabled] = useState(/* @__PURE__ */ new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(function() {
    if (!open || !homeworkId) return;
    setLoading(true);
    (async function() {
      try {
        var [gRes, pRes] = await Promise.all([
          fetch("/api/groups?adminId=" + encodeURIComponent(adminId)),
          fetch("/api/homework-group-schedule?adminId=" + encodeURIComponent(adminId) + "&homeworkId=" + encodeURIComponent(homeworkId))
        ]);
        var gData = await gRes.json();
        if (gRes.ok && Array.isArray(gData.groups)) {
          setGroups(gData.groups.map(function(g) {
            return { id: g.id, name: g.name, membersCount: Array.isArray(g.members) ? g.members.length : 0 };
          }));
        } else {
          toast.error(gData && gData.error || "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A");
        }
        var pData = await pRes.json();
        var newPlans = {};
        var newEnabled = /* @__PURE__ */ new Set();
        if (pRes.ok && Array.isArray(pData.plans)) {
          for (var i = 0; i < pData.plans.length; i++) {
            var p = pData.plans[i];
            if (!p || !p.groupId) continue;
            newPlans[p.groupId] = toLocalInputValue(p.unlockAt);
            newEnabled.add(p.groupId);
          }
        }
        setPlans(newPlans);
        setEnabled(newEnabled);
      } catch (e) {
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
      }
      setLoading(false);
    })();
  }, [open, homeworkId]);
  var toggleGroup = function(id) {
    var next = new Set(enabled);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setEnabled(next);
  };
  var save = async function() {
    setSaving(true);
    try {
      var payload = [];
      enabled.forEach(function(gid) {
        var v = plans[gid] || "";
        payload.push({ groupId: gid, unlockAt: v ? new Date(v).toISOString() : null });
      });
      var res = await fetch("/api/homework-group-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, homeworkId, plans: payload })
      });
      var data = await res.json();
      if (res.ok) {
        toast.success(data.message || "\u062A\u0645 \u0627\u0644\u062D\u0641\u0638");
        onOpenChange(false);
        if (onSaved) onSaved();
      } else {
        toast.error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
      }
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setSaving(false);
  };
  var hasAny = enabled.size > 0;
  return <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            جدولة المجموعات {homeworkTitle ? "\u2014 " + homeworkTitle : ""}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground leading-relaxed">
            علّم المجموعات اللي تشوف الواجب ده وحدد ميعاد كل مجموعة. قبل الميعاد الواجب <span className="font-bold text-foreground">مخفي تمامًا</span> عن المجموعة (من غير عداد) وبيظهر عند موعدها. المجموعات غير المحددة مش هتشوف الواجب أصلًا.
          </p>
          {loading ? <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div> : groups.length === 0 ? <div className="text-center py-6 space-y-1">
              <p className="text-sm text-muted-foreground">مفيش مجموعات لسه</p>
              <p className="text-[11px] text-muted-foreground">اعمل مجموعات الأول من تاب «المجموعات» في اللوحة</p>
            </div> : <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar">
              {groups.map(function(g) {
    var on = enabled.has(g.id);
    return <div key={g.id} className={"p-2.5 rounded-lg border space-y-2 " + (on ? "border-primary bg-primary/5" : "")}>
                    <button
      type="button"
      className="w-full flex items-center justify-between gap-2 cursor-pointer text-right"
      onClick={function() {
        toggleGroup(g.id);
      }}
    >
                      <span className="text-sm font-medium">{g.name}</span>
                      <span className="flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground">{g.membersCount} طالب</span>
                        <span className={"h-4 w-4 rounded border flex items-center justify-center " + (on ? "bg-primary border-primary text-primary-foreground" : "border-input")}>
                          {on && <Check className="h-3 w-3" />}
                        </span>
                      </span>
                    </button>
                    {on && <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <Input
      type="datetime-local"
      value={plans[g.id] || ""}
      className="h-8 text-[11px] flex-1"
      onChange={function(e) {
        setPlans(Object.assign({}, plans, { [g.id]: e.target.value }));
      }}
    />
                        <span className="text-[10px] text-muted-foreground whitespace-nowrap">فاضي = فورًا</span>
                      </div>}
                  </div>;
  })}
            </div>}
          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={function() {
    onOpenChange(false);
  }} disabled={saving}>إلغاء</Button>
            <Button size="sm" onClick={save} disabled={saving || loading}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin ml-1" />}
              {hasAny ? "\u062D\u0641\u0638 \u0627\u0644\u062C\u062F\u0648\u0644\u0629" : "\u0645\u0633\u062D \u0627\u0644\u062C\u062F\u0648\u0644\u0629 (\u0638\u0627\u0647\u0631 \u0644\u0644\u0643\u0644)"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>;
}
