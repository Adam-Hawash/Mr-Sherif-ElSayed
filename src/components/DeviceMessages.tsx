"use client";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BadgeCheck } from "lucide-react";
var DEVICE_KEY = "mg-device-id";
function readDeviceId() {
  try {
    var v = localStorage.getItem(DEVICE_KEY) || "";
    if (!v) {
      v = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "dev-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 14);
      localStorage.setItem(DEVICE_KEY, v);
    }
    return v;
  } catch (e) {
    return "";
  }
}
export function DeviceMessages({ langKey = "mg_lang" }) {
  var [open, setOpen] = useState(false);
  var [messages, setMessages] = useState([]);
  var [ar, setAr] = useState(false);
  useEffect(function() {
    try {
      setAr(localStorage.getItem(langKey) === "ar");
    } catch (e) {
    }
    var t = setTimeout(async function() {
      try {
        var dev = readDeviceId();
        if (!dev) return;
        var res = await fetch("/api/device-messages?deviceId=" + encodeURIComponent(dev));
        var data = {};
        try {
          data = await res.json();
        } catch (e) {
        }
        var list = Array.isArray(data && data.messages) ? data.messages : [];
        if (list.length > 0) {
          setMessages(list);
          setOpen(true);
        }
      } catch (e) {
      }
    }, 1200);
    return function() {
      clearTimeout(t);
    };
  }, []);
  async function ack() {
    setOpen(false);
    try {
      var dev = readDeviceId();
      if (!dev) return;
      await fetch("/api/device-messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: dev, ids: messages.map(function(m) {
          return m.id;
        }) })
      });
    } catch (e) {
    }
  }
  if (messages.length === 0 && !open) return null;
  return <Dialog open={open} onOpenChange={function(v) {
    if (!v) ack();
  }}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md rounded-2xl" dir={ar ? "rtl" : "ltr"}>
        <DialogHeader className="text-center space-y-3">
          <span className="mx-auto h-14 w-14 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <BadgeCheck className="h-8 w-8" />
          </span>
          <DialogTitle className="text-lg font-extrabold leading-snug">
            {ar ? "\u062A\u0645 \u062D\u0644 \u0634\u0643\u0648\u0649 \u0628\u062A\u0627\u0639\u062A\u0643 \u2705" : "Your issue has been resolved \u2705"}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            {ar ? "\u0627\u0644\u0645\u0633\u062A\u0631 \u0631\u062F \u0639\u0644\u0649 \u0627\u0644\u0634\u0643\u0648\u0649 \u0627\u0644\u0644\u064A \u0628\u0639\u062A\u0651\u0647\u0627 \u0645\u0646 \u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u2014 \u062F\u064A \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0628\u062A\u0627\u0639\u062A\u0643:" : "The teacher replied to the complaint you sent from this device \u2014 here is your message:"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2.5 max-h-[45vh] overflow-y-auto" style={{ scrollbarWidth: "thin" }}>
          {messages.map(function(m) {
    return <div key={m.id} className="rounded-xl border bg-card p-3.5 space-y-1.5">
                {m.title ? <p className="text-sm font-bold">{m.title}</p> : null}
                {m.body ? <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">{m.body}</p> : null}
              </div>;
  })}
        </div>
        <Button onClick={ack} className="w-full h-11 text-sm font-bold">
          {ar ? "\u062A\u0645\u0627\u0645\u060C \u0641\u0647\u0645\u062A" : "Got it"}
        </Button>
      </DialogContent>
    </Dialog>;
}
