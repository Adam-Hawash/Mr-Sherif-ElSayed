// eslint-disable-next-line react-hooks/exhaustive-deps
"use client";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Search, Users, X, Check } from "lucide-react";
import { toast } from "sonner";
export function parseTargetStudentIds(raw) {
  try {
    var p = JSON.parse(String(raw == null ? "[]" : raw));
    return Array.isArray(p) ? p.map(function(x) {
      return String(x);
    }) : [];
  } catch (e) {
    return [];
  }
}
export function StudentTargetPicker({
  open,
  onOpenChange,
  apiPath,
  itemId,
  initialIds,
  itemTitle,
  adminId,
  onSaved
}) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(/* @__PURE__ */ new Set());
  const [saving, setSaving] = useState(false);
  useEffect(function() {
    if (!open) return;
    setSelected(new Set(initialIds || []));
    setSearch("");
    var mounted = true;
    setLoading(true);
    (async function() {
      try {
        var res = await fetch("/api/students?page=1&pageSize=500");
        var data = {};
        try {
          data = await res.json();
        } catch (e) {
        }
        if (mounted && res.ok && Array.isArray(data.students)) {
          setStudents(data.students.map(function(s) {
            return { id: String(s.id), name: String(s.name || "\u0637\u0627\u0644\u0628"), phone: s.phone ? String(s.phone) : "", grade: s.grade ? String(s.grade) : "" };
          }));
        }
      } catch (e) {
      }
      if (mounted) setLoading(false);
    })();
    return function() {
      mounted = false;
    };
  }, [open]);
  var filtered = useMemo(function() {
    var q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(function(s) {
      return (s.name || "").toLowerCase().indexOf(q) !== -1 || (s.phone || "").indexOf(q) !== -1;
    });
  }, [students, search]);
  function toggle(id) {
    setSelected(function(prev) {
      var n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  function toggleVisibleAll() {
    setSelected(function(prev) {
      var n = new Set(prev);
      var allVisible = filtered.length > 0 && filtered.every(function(s) {
        return n.has(s.id);
      });
      if (allVisible) filtered.forEach(function(s) {
        return n.delete(s.id);
      });
      else filtered.forEach(function(s) {
        return n.add(s.id);
      });
      return n;
    });
  }
  async function save(ids) {
    setSaving(true);
    try {
      var res = await fetch(apiPath + "/" + itemId, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        /* (2026-و26) auth الأدمن — الـ PATCH بيتحقق ضد adminId فلازم نبعته */
        body: JSON.stringify({ adminId: adminId || "", targetStudentIds: ids })
      });
      if (res.ok) {
        toast.success(ids.length === 0 ? "\u062A\u0645 \u2014 \u0627\u0644\u0639\u0646\u0635\u0631 \u0638\u0627\u0647\u0631 \u0644\u0643\u0644 \u0627\u0644\u0637\u0644\u0627\u0628" : "\u062A\u0645 \u2014 \u0645\u0648\u062C\u0647 \u0644\u0640 " + ids.length + " \u0637\u0627\u0644\u0628 \u0628\u0633");
        if (onSaved) onSaved(ids);
        onOpenChange(false);
      } else {
        var d = {};
        try {
          d = await res.json();
        } catch (e) {
        }
        toast.error(d.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638", { duration: 8e3 });
      }
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644", { duration: 8e3 });
    }
    setSaving(false);
  }
  return <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-primary" />
            مين يشوف؟ {itemTitle ? <span className="text-muted-foreground font-normal text-sm truncate max-w-[180px]">({itemTitle})</span> : null}
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            من غير تحديد = <span className="font-bold text-foreground">كل الطلاب</span> يشوفوه.
            حدد طلاب معينين = <span className="font-bold text-foreground">هما بس</span> اللي هيشوفوه (زي الفيديوهات بالظبط).
          </DialogDescription>
        </DialogHeader>

        {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : <div className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="h-3.5 w-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
    value={search}
    onChange={function(e) {
      setSearch(e.target.value);
    }}
    placeholder="بحث بالاسم أو رقم التليفون…"
    className="h-8 text-xs pr-8"
  />
              </div>
              <Button type="button" variant="outline" size="sm" className="h-8 text-[10px] px-2 shrink-0" onClick={toggleVisibleAll}>
                تحديد الكل
              </Button>
            </div>

            <div className="h-[280px] overflow-y-auto rounded-lg border custom-scrollbar" style={{ scrollbarWidth: "thin" }}>
              <div className="p-1.5 space-y-0.5">
                {filtered.length === 0 ? <p className="text-xs text-muted-foreground text-center py-8">مفيش نتائج</p> : filtered.map(function(s) {
    var checked = selected.has(s.id);
    return <label
      key={s.id}
      className={"flex items-center gap-2.5 rounded-md px-2 py-1.5 cursor-pointer transition-colors " + (checked ? "bg-primary/10" : "hover:bg-muted/60")}
    >
                      {
      /* checkbox مخصص — بدون باكدجات خارجية */
    }
                      <span className={"flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 transition-colors " + (checked ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40 bg-transparent")}>
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{s.name}</p>
                        <p className="text-[10px] text-muted-foreground truncate" dir="ltr">{s.phone}{s.grade ? " \u2022 " + s.grade : ""}</p>
                      </div>
                    </label>;
  })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Badge variant={selected.size === 0 ? "secondary" : "default"} className="text-[10px] gap-1">
                <Users className="h-3 w-3" />
                {selected.size === 0 ? "\u0638\u0627\u0647\u0631 \u0644\u0643\u0644 \u0627\u0644\u0637\u0644\u0627\u0628" : "\u0645\u0648\u062C\u0647 \u0644\u0640 " + selected.size + " \u0637\u0627\u0644\u0628"}
              </Badge>
              {selected.size > 0 && <Button
    type="button"
    variant="ghost"
    size="sm"
    className="h-7 text-[10px] px-2 text-destructive"
    disabled={saving}
    onClick={function() {
      setSelected(/* @__PURE__ */ new Set());
    }}
  >
                  <X className="h-3 w-3 ml-0.5" /> إلغاء التحديد (الكل يشوفه)
                </Button>}
            </div>
          </div>}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" size="sm" disabled={saving} onClick={function() {
    onOpenChange(false);
  }}>إلغاء</Button>
          <Button type="button" size="sm" disabled={saving || loading} onClick={function() {
    save(Array.from(selected));
  }}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin ml-1" /> : null}
            حفظ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>;
}
