import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { MessageCircle, Send, Copy, Save, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { normalizeWaPhone, DEFAULT_PARENT_TEMPLATE, fillParentTemplate, buildParentMsgData } from "@/lib/parent-message";
export function WhatsAppParentDialog({ student, onOpenChange }) {
  const [waMessage, setWaMessage] = useState("");
  const [waLoading, setWaLoading] = useState(false);
  const [waSending, setWaSending] = useState(false);
  const [waSavingTpl, setWaSavingTpl] = useState(false);
  const [parentPhoneFromReport, setParentPhoneFromReport] = useState("");
  useEffect(function() {
    if (!student || !student.id) return;
    setWaMessage("");
    setParentPhoneFromReport("");
    setWaLoading(true);
    const reportP = fetch("/api/admin/reports?type=student&id=" + encodeURIComponent(student.id)).then((r) => r.json());
    const tplP = fetch("/api/admin/parent-msg-template").then((r) => r.json()).catch(() => null);
    Promise.all([reportP, tplP]).then(([data, tplData]) => {
      const tpl = tplData && tplData.template || tplData && tplData.fallback || DEFAULT_PARENT_TEMPLATE;
      if (data && data.student && data.student.parentPhone) setParentPhoneFromReport(String(data.student.parentPhone));
      setWaMessage(fillParentTemplate(tpl, buildParentMsgData(student && student.name || data && data.student && data.student.name || "", data || {})));
    }).catch(() => {
      setWaMessage(fillParentTemplate(DEFAULT_PARENT_TEMPLATE, buildParentMsgData(student && student.name || "", null)));
      toast.error("\u0645\u0639\u0631\u0641\u0634 \u0623\u062C\u064A\u0628 \u0646\u062A\u0627\u064A\u062C \u0627\u0644\u0637\u0627\u0644\u0628 \u0645\u0646 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u2014 \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0647\u062A\u062A\u0628\u0639\u062A \u0645\u0646 \u063A\u064A\u0631 \u0646\u062A\u0627\u064A\u062C");
    }).finally(() => setWaLoading(false));
  }, [student && student.id]);
  const waPhone = student ? normalizeWaPhone(parentPhoneFromReport || "") || normalizeWaPhone(student.parentPhone || "") || normalizeWaPhone(student.phone || "") : "";
  const waPhoneIsParent = !!(student && (normalizeWaPhone(parentPhoneFromReport || "") || normalizeWaPhone(student.parentPhone || "")));
  const sendWa = () => {
    if (!waPhone) {
      toast.error("\u0645\u0641\u064A\u0634 \u0631\u0642\u0645 \u0645\u0648\u0628\u0627\u064A\u0644 \u0635\u0627\u0644\u062D \u0644\u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u2014 \u0631\u0627\u062C\u0639 \u0631\u0642\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 \u0641\u064A \u0628\u064A\u0627\u0646\u0627\u062A\u0647");
      return;
    }
    const url = "https://wa.me/" + waPhone + "?text=" + encodeURIComponent(waMessage);
    window.open(url, "_blank");
  };
  const sendViaPlatform = async () => {
    if (!student) return;
    setWaSending(true);
    try {
      const res = await fetch("/api/admin/messages/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: waPhone || "", message: waMessage }) });
      const d = await res.json();
      if (d && d.ok && d.mode === "manual") {
        toast.info("\u0627\u0644\u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0645\u0634 \u0645\u0641\u0639\u0651\u0644 \u2014 \u0641\u062A\u062D\u062A\u0644\u0643 \u0648\u0627\u062A\u0633\u0627\u0628 \u062C\u0627\u0647\u0632 \u0628\u0627\u0644\u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u064A\u062F\u0648\u064A");
        window.open(d.waLink, "_blank");
      } else if (d && d.ok) {
        toast.success("\u0627\u062A\u0628\u0639\u062A\u062A \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0644\u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0639\u0628\u0631 \u0627\u0644\u0645\u0646\u0635\u0629 (" + (d.provider || d.mode) + ")");
      } else {
        toast.error(d && d.error || "\u0641\u0634\u0644 \u0627\u0644\u0625\u0631\u0633\u0627\u0644 \u2014 \u062C\u0631\u0628 \u0627\u0644\u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u064A\u062F\u0648\u064A");
      }
    } catch {
      toast.error("\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setWaSending(false);
  };
  const saveAsTemplate = async () => {
    if (!student) return;
    setWaSavingTpl(true);
    try {
      const tpl = waMessage.split(student.name).join("{student}");
      const res = await fetch("/api/admin/parent-msg-template", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ template: tpl }) });
      const d = await res.json();
      if (d && d.ok) toast.success("\u0627\u062A\u062D\u0641\u0638 \u0643\u0642\u0627\u0644\u0628 \u0627\u0641\u062A\u0631\u0627\u0636\u064A \u2014 \u0627\u0633\u0645 \u0627\u0644\u0637\u0627\u0644\u0628 \u0627\u062A\u0639\u0648\u0636 \u0628\u0640 {student} \u0639\u0634\u0627\u0646 \u0627\u0644\u0642\u0627\u0644\u0628 \u064A\u0641\u0636\u0644 \u0639\u0627\u0645");
      else toast.error(d && d.error || "\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
    } catch {
      toast.error("\u062D\u0635\u0644 \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setWaSavingTpl(false);
  };
  const copyWa = async () => {
    try {
      await navigator.clipboard.writeText(waMessage);
      toast.success("\u062A\u0645 \u0646\u0633\u062E \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u2014 \u0627\u0628\u0639\u062A\u0647\u0627 \u0644\u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631");
    } catch {
      toast.error("\u0645\u0639\u0631\u0641\u0634 \u0623\u0646\u0633\u062E \u2014 \u0627\u0646\u0633\u062E \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u064A\u062F\u0648\u064A\u064B\u0627 \u0645\u0646 \u0627\u0644\u0635\u0646\u062F\u0648\u0642");
    }
  };
  return <Dialog open={!!student} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-green-600" />
            رسالة لولي الأمر: {student?.name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            الرقم المستخدم:{" "}
            {waPhone ? <span dir="ltr" className="font-bold text-foreground">+{waPhone}</span> : <span className="font-bold text-red-500">مفيش رقم صالح</span>}
            {" "}({waPhoneIsParent ? "\u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631" : "\u0627\u0644\u0637\u0627\u0644\u0628"})
          </p>
          {waLoading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : <Textarea value={waMessage} onChange={(e) => setWaMessage(e.target.value)} rows={14} className="text-sm leading-relaxed" placeholder="الرسالة بتتجهز هنا…" />}
          <div className="flex gap-2 flex-wrap">
            <Button className="flex-1 min-w-[140px] gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white" onClick={sendViaPlatform} disabled={waLoading || waSending || !waMessage}>
              {waSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              إرسال عبر المنصة
            </Button>
            <Button className="flex-1 min-w-[140px] gap-1.5 bg-green-600 hover:bg-green-700 text-white" onClick={sendWa} disabled={waLoading || !waMessage}>
              <MessageCircle className="h-4 w-4" />
              إرسال واتساب
            </Button>
            <Button variant="outline" className="gap-1.5" onClick={copyWa} disabled={waLoading || !waMessage}>
              <Copy className="h-4 w-4" />
              نسخ الرسالة
            </Button>
            <Button variant="outline" className="gap-1.5" onClick={saveAsTemplate} disabled={waLoading || waSavingTpl || !waMessage}>
              {waSavingTpl ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              حفظ كقالب افتراضي
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">«إرسال عبر المنصة» بيتبعت أوتوماتيك لو فيه مزود رسائل مفعّل في إعدادات المنصة — لو مفيش، هيفتحلك واتساب جاهز (wa.me — مجاني 100%). «حفظ كقالب افتراضي» بيخلي الرسالة دي هي القالب الافتراضي لكل الطلاب (اسم الطالب بيتعوض تلقائيًا).</p>
        </div>
      </DialogContent>
    </Dialog>;
}
