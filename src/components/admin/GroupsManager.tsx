"use client";
import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Loader2, Plus, Pencil, Trash2, Users, UserPlus, X, Search, Clock, Star } from "lucide-react";
import { toast } from "sonner";
import { useAppStore } from "@/stores/app-store";
export function GroupsManager() {
  const adminId = useAppStore(function(s) {
    return s.currentAdmin?.id || "";
  });
  const [groups, setGroups] = useState([]);
  const [unassigned, setUnassigned] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newTime, setNewTime] = useState("");
  const [creating, setCreating] = useState(false);
  const [renamingId, setRenamingId] = useState("");
  const [renameVal, setRenameVal] = useState("");
  const [timeEditingId, setTimeEditingId] = useState("");
  const [timeVal, setTimeVal] = useState("");
  const [mainTime, setMainTime] = useState("");
  const [mainTimeEditing, setMainTimeEditing] = useState(false);
  const [mainTimeVal, setMainTimeVal] = useState("");
  const [managingId, setManagingId] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  var load = useCallback(async function() {
    if (!adminId) return;
    setLoading(true);
    try {
      var res = await fetch("/api/groups?adminId=" + encodeURIComponent(adminId));
      var data = await res.json();
      if (res.ok) {
        setGroups(Array.isArray(data.groups) ? data.groups : []);
        setUnassigned(Array.isArray(data.unassigned) ? data.unassigned : []);
        setMainTime(String(data.mainGroupTime || ""));
      } else {
        toast.error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A");
      }
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setLoading(false);
  }, [adminId]);
  useEffect(function() {
    load();
  }, [load]);
  var createGroup = async function() {
    var name = newName.trim();
    var time = newTime.trim();
    if (!name) {
      toast.error("\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629");
      return;
    }
    if (!time) {
      toast.error("\u0644\u0627\u0632\u0645 \u062A\u062D\u062F\u062F \u0648\u0642\u062A \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u2014 \u0632\u064A: \u0627\u0644\u0633\u0628\u062A 4 \u0639\u0635\u0631\u064B\u0627");
      return;
    }
    if (!adminId) {
      toast.error("\u0645\u0641\u064A\u0634 \u062C\u0644\u0633\u0629 \u0623\u062F\u0645\u0646");
      return;
    }
    setCreating(true);
    try {
      var res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, name, meetingTime: time })
      });
      var data = await res.json();
      if (res.ok) {
        toast.success(data.message || "\u062A\u0645 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629");
        setNewName("");
        setNewTime("");
        load();
      } else toast.error(data.error || "\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0625\u0646\u0634\u0627\u0621");
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setCreating(false);
  };
  var renameGroup = async function(id) {
    var name = renameVal.trim();
    if (!name) {
      toast.error("\u0627\u0643\u062A\u0628 \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062C\u062F\u064A\u062F");
      return;
    }
    try {
      var res = await fetch("/api/groups", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, id, name })
      });
      var data = await res.json();
      if (res.ok) {
        toast.success("\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0627\u0633\u0645");
        setRenamingId("");
        load();
      } else toast.error(data.error || "\u062E\u0637\u0623");
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
  };
  var saveTime = async function(id, time, isMain) {
    var t = (time || "").trim();
    if (!t) {
      toast.error("\u0627\u0643\u062A\u0628 \u0648\u0642\u062A \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u2014 \u0632\u064A: \u0627\u0644\u0633\u0628\u062A 4 \u0639\u0635\u0631\u064B\u0627");
      return;
    }
    try {
      var res = await fetch("/api/groups", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, id, meetingTime: t })
      });
      var data = await res.json();
      if (res.ok) {
        toast.success(data.message || "\u062A\u0645 \u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0648\u0642\u062A");
        setTimeEditingId("");
        setMainTimeEditing(false);
        load();
      } else toast.error(data.error || "\u062E\u0637\u0623");
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
  };
  var deleteGroup = async function(g) {
    if (!confirm("\u062D\u0630\u0641 \u0645\u062C\u0645\u0648\u0639\u0629 \xAB" + g.name + "\xBB\u061F \u0627\u0644\u0637\u0644\u0627\u0628 \u0627\u0644\u0644\u064A \u0641\u064A\u0647\u0627 \u0647\u064A\u0637\u0644\u0639\u0648\u0627 \u0645\u0646\u0647\u0627 (\u0645\u0634 \u0647\u064A\u062A\u062D\u0630\u0641\u0648\u0627 \u0645\u0646 \u0627\u0644\u0645\u0646\u0635\u0629)")) return;
    try {
      var res = await fetch("/api/groups?adminId=" + encodeURIComponent(adminId) + "&id=" + encodeURIComponent(g.id), { method: "DELETE" });
      var data = await res.json();
      if (res.ok) {
        toast.success(data.message || "\u062A\u0645 \u0627\u0644\u062D\u0630\u0641");
        load();
      } else toast.error(data.error || "\u062E\u0637\u0623");
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
  };
  var assignStudents = async function(studentIds, groupId, groupName) {
    if (studentIds.length === 0) return;
    try {
      var res = await fetch("/api/groups/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, studentIds, groupId })
      });
      var data = await res.json();
      if (res.ok) {
        toast.success(data.message || "\u062A\u0645");
        load();
      } else toast.error(data.error || "\u062E\u0637\u0623");
    } catch (e) {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
  };
  var removeMember = async function(studentId, groupId) {
    await assignStudents([studentId], "", "");
    void groupId;
  };
  var managing = groups.find(function(g) {
    return g.id === managingId;
  }) || null;
  var q = memberQuery.trim().toLowerCase();
  var filteredMembers = managing && q ? managing.members.filter(function(m) {
    return (m.name || "").toLowerCase().indexOf(q) !== -1 || (m.phone || "").indexOf(q) !== -1;
  }) : managing ? managing.members : [];
  var filteredUnassigned = managing && q ? unassigned.filter(function(m) {
    return (m.name || "").toLowerCase().indexOf(q) !== -1 || (m.phone || "").indexOf(q) !== -1;
  }) : unassigned;
  return <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg">المجموعات</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">قسّم طلابك مجموعات (زي مجموعة السبت ومجموعة التلات) — وبعدين وجّه الفيديوهات والامتحانات والواجبات لمجموعة معينة بميعادها</p>
          </div>
          <div className="flex gap-1.5 w-full sm:w-auto">
            <Input
    value={newName}
    onChange={function(e) {
      setNewName(e.target.value);
    }}
    placeholder='اسم المجموعة — زي «مجموعة السبت»'
    className="h-9 text-sm flex-1 sm:w-44"
    onKeyDown={function(e) {
      if (e.key === "Enter") createGroup();
    }}
  />
            {
    /* (2026-و38) الميعاد إلزامي — طلب المستر: كل مجموعة لازم ليها وقت */
  }
            <Input
    value={newTime}
    onChange={function(e) {
      setNewTime(e.target.value);
    }}
    placeholder='وقت المجموعة — زي: السبت 4 عصرًا'
    className="h-9 text-sm flex-1 sm:w-48"
    onKeyDown={function(e) {
      if (e.key === "Enter") createGroup();
    }}
  />
            <Button size="sm" className="h-9 text-xs" disabled={creating} onClick={createGroup}>
              {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}مجموعة جديدة
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : <div className="space-y-3">
            {
    /* (2026-و38) المجموعة الرئيسية — كل الطلاب — ليها ميعاد برضه طلب المستر */
  }
            <div className="p-3 rounded-lg border-2 border-primary/40 bg-primary/5 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-sm">المجموعة الرئيسية</span>
                  <Badge variant="secondary" className="text-[10px]">كل الطلاب</Badge>
                </div>
                {mainTimeEditing ? <div className="flex gap-1">
                    <Input
    value={mainTimeVal}
    onChange={function(e) {
      setMainTimeVal(e.target.value);
    }}
    placeholder="زي: السبت 4 عصرًا"
    className="h-8 w-44 text-sm"
    autoFocus
    onKeyDown={function(e) {
      if (e.key === "Enter") saveTime("__main__", mainTimeVal, true);
    }}
  />
                    <Button size="sm" className="h-8 text-xs" onClick={function() {
    saveTime("__main__", mainTimeVal, true);
  }}>حفظ</Button>
                    <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={function() {
    setMainTimeEditing(false);
  }}>إلغاء</Button>
                  </div> : <div className="flex items-center gap-2">
                    {mainTime ? <Badge className="text-[11px] gap-1 bg-primary/10 text-primary border-primary/30"><Clock className="h-3 w-3" />{mainTime}</Badge> : <Badge className="text-[11px] bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">محتاجة تحديد وقت</Badge>}
                    <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={function() {
    setMainTimeEditing(true);
    setMainTimeVal(mainTime || "");
  }}>
                      <Clock className="h-3 w-3" />{mainTime ? "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0648\u0642\u062A" : "\u062D\u062F\u062F \u0627\u0644\u0648\u0642\u062A"}
                    </Button>
                  </div>}
              </div>
              <p className="text-[11px] text-muted-foreground">دي مجموعة كل الطلاب الافتراضية — أي محتوى من غير استهداف مجموعات بيظهر لكل الطلاب</p>
            </div>
            {groups.length === 0 ? <div className="text-center py-10 space-y-2">
                <Users className="h-8 w-8 text-muted-foreground mx-auto" />
                <p className="text-muted-foreground text-sm">مفيش مجموعات لسه — اكتب اسم المجموعة وميعادها فوق واضغط «مجموعة جديدة»</p>
              </div> : <div className="space-y-3 max-h-[520px] overflow-y-auto custom-scrollbar">
                {groups.map(function(g) {
    return <div key={g.id} className="p-3 rounded-lg border bg-card space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      {renamingId === g.id ? <div className="flex gap-1">
                          <Input
      value={renameVal}
      onChange={function(e) {
        setRenameVal(e.target.value);
      }}
      className="h-8 w-44 text-sm"
      autoFocus
      onKeyDown={function(e) {
        if (e.key === "Enter") renameGroup(g.id);
      }}
    />
                          <Button size="sm" className="h-8 text-xs" onClick={function() {
      renameGroup(g.id);
    }}>حفظ</Button>
                          <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={function() {
      setRenamingId("");
    }}>إلغاء</Button>
                        </div> : <>
                          <span className="font-semibold text-sm">{g.name}</span>
                          <Badge variant="secondary" className="text-[10px]">{g.members.length} طالب</Badge>
                          {g.meetingTime ? <Badge className="text-[10px] gap-1 bg-primary/10 text-primary border-primary/30"><Clock className="h-3 w-3" />{g.meetingTime}</Badge> : <Badge className="text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">من غير وقت</Badge>}
                        </>}
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" className="h-8 text-xs" onClick={function() {
      setManagingId(managingId === g.id ? "" : g.id);
      setMemberQuery("");
    }}>
                        <UserPlus className="h-3 w-3" />إدارة الطلاب
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-primary" title="تحديد/تعديل وقت المجموعة" onClick={function() {
      setTimeEditingId(timeEditingId === g.id ? "" : g.id);
      setTimeVal(g.meetingTime || "");
    }}><Clock className="h-3.5 w-3.5" /></Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-600" title="تسمية" onClick={function() {
      setRenamingId(g.id);
      setRenameVal(g.name);
    }}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" title="حذف المجموعة" onClick={function() {
      deleteGroup(g);
    }}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                  {timeEditingId === g.id && <div className="flex gap-1 items-center border-t pt-2">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <Input
      value={timeVal}
      onChange={function(e) {
        setTimeVal(e.target.value);
      }}
      placeholder="اكتب ميعاد المجموعة — زي: السبت 4 عصرًا"
      className="h-8 flex-1 text-sm"
      autoFocus
      onKeyDown={function(e) {
        if (e.key === "Enter") saveTime(g.id, timeVal);
      }}
    />
                      <Button size="sm" className="h-8 text-xs" onClick={function() {
      saveTime(g.id, timeVal);
    }}>حفظ الوقت</Button>
                      <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={function() {
      setTimeEditingId("");
    }}>إلغاء</Button>
                    </div>}
                  {managingId === g.id && <div className="border-t pt-2 space-y-2">
                      <div className="relative">
                        <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input value={memberQuery} onChange={function(e) {
      setMemberQuery(e.target.value);
    }} placeholder="بحث بالاسم أو الرقم" className="h-8 pr-8 text-xs" />
                      </div>
                      {
      /* أعضاء المجموعة */
    }
                      <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                        {filteredMembers.length === 0 ? <p className="text-[11px] text-muted-foreground text-center py-2">مفيش طلاب في المجموعة — ضيفهم من اللي تحت</p> : filteredMembers.map(function(m) {
      return <div key={m.id} className="flex items-center justify-between gap-2 p-1.5 rounded bg-muted/50">
                              <span className="text-xs font-medium truncate">{m.name} <span className="text-muted-foreground" dir="ltr">({m.phone})</span></span>
                              <button
        type="button"
        className="shrink-0 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded p-1 cursor-pointer"
        title="إخراج من المجموعة"
        onClick={function() {
          removeMember(m.id, g.id);
        }}
      ><X className="h-3.5 w-3.5" /></button>
                            </div>;
    })}
                      </div>
                      {
      /* الطلاب غير المسندين */
    }
                      <div>
                        <p className="text-[11px] font-semibold text-muted-foreground mb-1">طلاب من غير مجموعة — اضغط لإضافته للمجموعة:</p>
                        <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                          {filteredUnassigned.length === 0 ? <p className="text-[11px] text-muted-foreground text-center py-2">كل الطلاب متسكنين في مجموعات</p> : filteredUnassigned.slice(0, 50).map(function(m) {
      return <button
        key={m.id}
        type="button"
        className="w-full flex items-center justify-between gap-2 p-1.5 rounded border hover:bg-muted/60 cursor-pointer text-right"
        onClick={function() {
          assignStudents([m.id], g.id, g.name);
        }}
      >
                                <span className="text-xs truncate">{m.name} <span className="text-muted-foreground" dir="ltr">({m.phone})</span></span>
                                <Plus className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              </button>;
    })}
                        </div>
                      </div>
                    </div>}
                </div>;
  })}
              </div>}
          </div>}
      </CardContent>
    </Card>;
}
