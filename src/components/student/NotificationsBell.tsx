"use client";
import { getMyPhone } from "@/lib/my-identity";
import * as React from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import { toast } from "sonner";
export function NotificationsBell({ studentId }) {
  var openState = React.useState(false);
  var open = openState[0];
  var setOpen = openState[1];
  var itemsState = React.useState([]);
  var items = itemsState[0];
  var setItems = itemsState[1];
  var unreadState = React.useState(0);
  var unread = unreadState[0];
  var setUnread = unreadState[1];
  var iconState = React.useState("/push-icon.png");
  var siteIcon = iconState[0];
  var setSiteIcon = iconState[1];
  var boxRef = React.useRef(null);
  var load = React.useCallback(async function() {
    if (!studentId) return;
    try {
      var res = await fetch("/api/notifications?studentId=" + encodeURIComponent(studentId) + "&phone=" + encodeURIComponent(getMyPhone()), { cache: "no-store" });
      var json = await res.json();
      if (res.ok) {
        setItems(json.notifications || []);
        setUnread(Number(json.unreadCount) || 0);
        if (json.site && json.site.icon) setSiteIcon(String(json.site.icon));
      }
    } catch (e) {
    }
  }, [studentId]);
  React.useEffect(function() {
    if (!studentId) return;
    load();
    var t = setInterval(function() {
      if (!document.hidden) load();
    }, 6e4);
    function onVis() {
      if (!document.hidden) load();
    }
    document.addEventListener("visibilitychange", onVis);
    return function() {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [studentId, load]);
  React.useEffect(function() {
    if (!open) return;
    var onDoc = function(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return function() {
      document.removeEventListener("mousedown", onDoc);
    };
  }, [open]);
  var markAll = async function() {
    try {
      await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, phone: getMyPhone(), action: "read-all" })
      });
      setItems(function(prev) {
        return prev.map(function(n) {
          return Object.assign({}, n, { read: true });
        });
      });
      setUnread(0);
      toast.success("\u062A\u0645\u0627\u0645 \u2014 \u0643\u0644 \u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A \u0627\u062A\u0642\u0631\u064A\u062A \u2713");
    } catch (e) {
    }
  };
  var deleteNotif = async function(id) {
    setItems(function(prev) {
      return prev.filter(function(n) {
        return n.id !== id;
      });
    });
    try {
      await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, action: "delete", id })
      });
    } catch (e) {
    }
    load();
  };
  if (!studentId) return null;
  return <div className="relative" ref={boxRef}>
      <button
    type="button"
    onClick={function() {
      setOpen(!open);
      if (!open) load();
    }}
    className="relative inline-flex items-center justify-center h-9 w-9 rounded-lg hover:bg-muted transition-colors cursor-pointer"
    aria-label={"\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A" + (unread > 0 ? " \u2014 \u0639\u0646\u062F\u0643 " + unread + " \u0625\u0634\u0639\u0627\u0631 \u062C\u062F\u064A\u062F" : "")}
  >
        <Bell className="h-4.5 w-4.5" />
        {unread > 0 && <span className="absolute -top-0.5 -left-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 9 ? "9+" : unread}
          </span>}
      </button>
      {open && <div className="absolute left-0 top-full mt-2 z-50 w-[min(92vw,360px)] rounded-xl border border-border bg-card shadow-xl overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border bg-muted/40">
            <p className="text-xs font-bold">الإشعارات {unread > 0 ? "(" + unread + " \u062C\u062F\u064A\u062F)" : ""}</p>
            {unread > 0 && <button type="button" onClick={markAll} className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer">
                <CheckCheck className="h-3.5 w-3.5" /> علّم الكل مقروء
              </button>}
          </div>
          <p className="text-[10px] text-muted-foreground px-3 pt-2">دوس على الـ ✕ اللي جنب أي إشعار يمسح نهائيًا — مش هيظهر تاني</p>
          <div className="max-h-96 overflow-y-auto custom-scrollbar">
            {items.length === 0 ? <p className="text-xs text-muted-foreground text-center py-6">مفيش إشعارات لسه — أول ما المستر يبعت حاجة هتلاقيها هنا</p> : items.map(function(n) {
    return <div key={n.id} className={"px-3 py-2.5 border-b border-border/60 last:border-0 " + (n.read ? "opacity-70" : "bg-primary/5")}>
                    <div className="flex items-start gap-2">
                      {
      /* (2026-و97) الفافيكون بتاعة المنصة على كل إشعار */
    }
                      <img src={siteIcon} alt="" aria-hidden="true" className="mt-0.5 h-7 w-7 shrink-0 rounded-lg border border-border/60 bg-background object-contain p-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className={"text-xs leading-snug break-words " + (n.read ? "text-foreground" : "font-bold text-foreground")}>{n.title}</p>
                        {n.body && <p className="text-[11px] text-muted-foreground mt-0.5 whitespace-pre-wrap break-words">{n.body}</p>}
                        <p className="text-[10px] text-muted-foreground mt-1">
                          {new Date(n.createdAt).toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                      {!n.read && <span className="shrink-0 h-2 w-2 rounded-full bg-red-500 mt-1.5" />}
                      {
      /* (2026-ج2) زرار X — يمسح الإشعار نهائيًا */
    }
                      <button
      type="button"
      onClick={function() {
        deleteNotif(n.id);
      }}
      className="shrink-0 h-6 w-6 rounded-md hover:bg-destructive/10 hover:text-destructive text-muted-foreground flex items-center justify-center cursor-pointer transition-colors"
      aria-label="مسح الإشعار نهائيًا"
      title="مسح نهائي — مش هيظهر تاني"
    >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>;
  })}
          </div>
        </div>}
    </div>;
}
export default NotificationsBell;
