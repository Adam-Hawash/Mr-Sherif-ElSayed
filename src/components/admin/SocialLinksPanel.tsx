"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Facebook, MessageCircle, Instagram, Save, Loader2, Link2 } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { PlatformLoader } from "@/components/PlatformLoader";
export function SocialLinksPanel() {
  const [links, setLinks] = useState({ social_facebook: "", social_whatsapp_channel: "", social_instagram: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const loadLinks = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/social-links");
      const data = await res.json();
      setLinks({
        social_facebook: data.social_facebook || "",
        social_whatsapp_channel: data.social_whatsapp_channel || "",
        social_instagram: data.social_instagram || ""
      });
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0631\u0648\u0627\u0628\u0637");
    }
    setLoading(false);
  };
  useEffect(() => {
    loadLinks();
  }, []);
  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/social-links", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(links)
      });
      if (res.ok) {
        toast.success("\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u0631\u0648\u0627\u0628\u0637 \u0628\u0646\u062C\u0627\u062D | Social links saved");
        const store = await import("@/stores/app-store");
        store.useAppStore.getState().setSocialLinks(links);
        const cfg = store.useAppStore.getState().siteConfig;
        store.useAppStore.getState().setSiteConfig({ ...cfg, ...links });
      } else {
        toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062D\u0641\u0638");
      }
    } catch {
      toast.error("\u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u0627\u062A\u0635\u0627\u0644");
    }
    setSaving(false);
  };
  if (loading) return <PlatformLoader variant="inline" label="جاري تحميل الروابط..." />;
  return <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center justify-between">
          <span className="flex items-center gap-2"><Link2 className="h-5 w-5" />الروابط الاجتماعية | Social Links</span>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "\u062C\u0627\u0631\u064A \u0627\u0644\u062D\u0641\u0638..." : "\u062D\u0641\u0638 | Save"}
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-sm text-muted-foreground">أدخل روابط حساباتك الرسمية وستظهر تلقائياً في الموقع | Enter your official account links and they will appear on the site</p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label className="text-xs flex items-center gap-1.5"><Facebook className="h-3.5 w-3.5" />Facebook</Label>
            <Input
    value={links.social_facebook}
    onChange={(e) => setLinks({ ...links, social_facebook: e.target.value })}
    placeholder="https://facebook.com/..."
    dir="ltr"
  />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs flex items-center gap-1.5"><MessageCircle className="h-3.5 w-3.5" />WhatsApp Channel</Label>
            <Input
    value={links.social_whatsapp_channel}
    onChange={(e) => setLinks({ ...links, social_whatsapp_channel: e.target.value })}
    placeholder="https://whatsapp.com/channel/..."
    dir="ltr"
  />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs flex items-center gap-1.5"><Instagram className="h-3.5 w-3.5" />Instagram</Label>
            <Input
    value={links.social_instagram}
    onChange={(e) => setLinks({ ...links, social_instagram: e.target.value })}
    placeholder="https://instagram.com/..."
    dir="ltr"
  />
          </div>
        </div>
      </CardContent>
    </Card>;
}
