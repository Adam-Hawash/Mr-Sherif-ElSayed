import { NextResponse } from "next/server";
import { streamableId } from "@/lib/intro-video";
var CACHE_TTL = 60 * 60 * 1e3;
var resolveCache = /* @__PURE__ */ new Map();
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    var raw = String(searchParams.get("url") || "");
    var id = streamableId(raw);
    if (!id) {
      return NextResponse.json({ ok: false, error: "\u0644\u064A\u0646\u0643 \u0633\u062A\u0631\u064A\u0645\u0627\u0628\u0644 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D" }, { status: 400 });
    }
    var hit = resolveCache.get(id);
    if (hit && Date.now() - hit.at < CACHE_TTL) {
      return NextResponse.json({ ok: true, mp4: hit.mp4, poster: hit.poster });
    }
    var res = await fetch("https://api.streamable.com/videos/" + encodeURIComponent(id), {
      cache: "no-store",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SherifMathPlatform/1.0)" }
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: "\u0641\u0634\u0644 \u062C\u0644\u0628 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0645\u0646 \u0633\u062A\u0631\u064A\u0645\u0627\u0628\u0644" }, { status: 502 });
    }
    var data = null;
    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }
    var mp4 = data && data.files && data.files.mp4 && data.files.mp4.url;
    if (!mp4 || typeof mp4 !== "string") {
      return NextResponse.json(
        { ok: false, error: "\u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0644\u0633\u0647 \u0628\u064A\u062A\u062C\u0647\u0632 \u0639\u0644\u0649 \u0633\u062A\u0631\u064A\u0645\u0627\u0628\u0644 \u0623\u0648 \u0645\u0634 \u0645\u062A\u0627\u062D" },
        { status: 404 }
      );
    }
    var poster = data && typeof data.thumbnail_url === "string" ? data.thumbnail_url : "";
    resolveCache.set(id, { mp4, poster, at: Date.now() });
    return NextResponse.json({ ok: true, mp4, poster });
  } catch (error) {
    console.error("resolve-video error:", error);
    return NextResponse.json({ ok: false, error: "\u0641\u0634\u0644 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0633\u062A\u0631\u064A\u0645\u0627\u0628\u0644" }, { status: 502 });
  }
}
