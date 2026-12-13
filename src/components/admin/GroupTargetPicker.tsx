// eslint-disable-next-line react-hooks/exhaustive-deps
"use client";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Check, Users } from "lucide-react";
import { toast } from "sonner";
import { useAppStore } from "@/stores/app-store";
export function GroupTargetPicker({
  open,
  onOpenChange,
  apiPath,
  itemId,
  itemTitle,
  initialIds,
  adminId,
  onSaved
}) {
  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState(new Set(initialIds));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const storeAdminId = useAppStore(function(s) {
    return s.currentAdmin?.id || "";
  });
  useEffect(function() {
    if (!open) return;
    setSelected(new Set(initialIds || []));
    setLoading(true);
    (async function() {
      try {
        var aid = adminId || storeAdminId;
        var res = await fetch("/api/groups?adminId=" + encodeURIComponent(aid));
        var data = await res.json();
        if (res.ok && Array.isArray(data.groups)) {
          setGroups(data.groups.map(function(g) {
            return { id: g.id, name: g.name, membersCount: Array.isArray(g.members) ? g.members.length : 0 };
          }));
        } else {
          toast.error(data && data.error || "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A");
        }
      } catch (e) {
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
      }
      setLoading(false);
    })();
  }, [open]);
  var toggle = function(id) {
    var next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };
  var save = async function() {
    setSaving(true);
    try {
      var aid = adminId || storeAdminId;
      var body = { targetGroupIds: Array.from(selected) };
      if (aid) body.adminId = aid;
      var res = await fetch(apiPath + "/" + itemId, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      var data = await res.json().catch(function() {
        return {};
      });
      if (res.ok) {
        toast.success(selected.size === 0 ? "\u062A\u0645 \u2014 \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0638\u0627\u0647\u0631 \u0644\u0643\u0644 \u0627\u0644\u0637\u0644\u0627\u0628" : "\u062A\u0645 \u2014 \u0645\u0648\u062C\u0647 \u0644\u0640 " + selected.size + " \u0645\u062C\u0645\u0648\u0639\u0629");
        onOpenChange(false);
        if (onSaved) onSaved();
      } else {
        toast.error(data && data.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
      }
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setSaving(false);
  };
  return <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            تحديد المجموعات {itemTitle ? "\u2014 " + itemTitle : ""}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground leading-relaxed">
            علّم المجموعات اللي هتشوف العنصر ده. من غير تحديد = كل الطلاب يشوفوه. لو محدد ميعاد الظهور، المجموعات المحددة مش هتشوفه غير في ميعادها.
          </p>
          {loading ? <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div> : groups.length === 0 ? <div className="text-center py-6 space-y-1">
              <p className="text-sm text-muted-foreground">مفيش مجموعات لسه</p>
              <p className="text-[11px] text-muted-foreground">اعمل مجموعات الأول من تاب «المجموعات» في اللوحة</p>
            </div> : <div className="space-y-1.5 max-h-64 overflow-y-auto custom-scrollbar">
              {groups.map(function(g) {
    var on = selected.has(g.id);
    return <button
      key={g.id}
      type="button"
      className={"w-full flex items-center justify-between gap-2 p-2.5 rounded-lg border text-right cursor-pointer transition-colors " + (on ? "border-primary bg-primary/10" : "hover:bg-muted/60")}
      onClick={function() {
        toggle(g.id);
      }}
    >
                    <span className="text-sm font-medium">{g.name}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-[10px] text-muted-foreground">{g.membersCount} طالب</span>
                      <span className={"h-4 w-4 rounded border flex items-center justify-center " + (on ? "bg-primary border-primary text-primary-foreground" : "border-input")}>
                        {on && <Check className="h-3 w-3" />}
                      </span>
                    </span>
                  </button>;
  })}
            </div>}
          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={function() {
    onOpenChange(false);
  }} disabled={saving}>إلغاء</Button>
            <Button size="sm" onClick={save} disabled={saving || loading}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin ml-1" />}
              حفظ
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>;
}
