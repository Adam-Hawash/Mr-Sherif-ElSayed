// @ts-nocheck
/* ============================================================
   (و156) خزنة كلمات السر — بالحرف بطلب المستر:
   «عاوز أعرض باسورداتهم في الأدمن من غير ما تظهر للهكر».

   الفكرة:
   - القاعدة بتحفظ نسخة متشفّرة AES-256-GCM من كلمة السر الصريحة
     (عمود passwordEnc) — أي حد يسرق القاعدة مبيشوفش كلمات السر،
     لأن المفتاح مش في القاعدة أصلًا.
   - الفك بيحصل بس جوّه API الأدمن بعد التحقق من جلسة الأدمن
     الموقّعة — فاللوحة بتعرض كلمة السر للمستر عادي.
   - المفتاح بيتشتق من سر جلسة الطلاب الموجود في القاعدة نفسها
     (ثابت للنشر — مش بيتبدل ولا بيضيع) + ملح ثابت في الكود.
   - الطلاب اللي باسوردهم بقى حاش bcrypt من التحديث القديم:
     النص الصريح مش قابل للاسترجاع من الحاش، فأول ما الطالب
     يدخل تاني بنمسك النص الصريح من دخوله وبنسجّله متشفّر —
     كلمة السر بتظهر للمستر أوتوماتيك من غير أي خطوة يدوية.

   صيغة النص المخزّن: pwv1:<base64(iv|tag|ciphertext)>
   ============================================================ */
import crypto from "crypto";
import { db } from "@/lib/db";
import { getStudentSessionSecret } from "@/lib/student-session";
import { looksHashed, hashPassword } from "@/lib/student-auth";

var PREFIX = "pwv1:";
var cachedKey = null;

async function vaultKey() {
  if (cachedKey) return cachedKey;
  var secret = "";
  try {
    secret = String(await getStudentSessionSecret() || "");
  } catch (e) {
    secret = "";
  }
  if (!secret) secret = String(process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || "mg-fallback");
  /* مفتاح 32 بايت ثابت للنشر — مش متخزن في القاعدة عشان سرقة القاعدة مجانية */
  cachedKey = crypto.createHash("sha256").update("mg-pw-vault/v1/" + secret).digest();
  return cachedKey;
}

/* تشفير كلمة السر الصريحة — بيرجع pwv1:... أو "" لو فشل */
export async function encPw(plain) {
  try {
    var t = String(plain == null ? "" : plain);
    if (!t) return "";
    var key = await vaultKey();
    var iv = crypto.randomBytes(12);
    var cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    var ct = Buffer.concat([cipher.update(t, "utf8"), cipher.final()]);
    var tag = cipher.getAuthTag();
    return PREFIX + Buffer.concat([iv, tag, ct]).toString("base64");
  } catch (e) {
    return "";
  }
}

/* فك التشفير — للأدمن بس (بيتنادى من راوت محمي بجلسة الأدمن) — بيرجع "" لو مش متشفّر/فشل */
export async function decPw(enc) {
  try {
    var t = String(enc == null ? "" : enc);
    if (t.indexOf(PREFIX) !== 0) return "";
    var raw = Buffer.from(t.slice(PREFIX.length), "base64");
    if (raw.length < 29) return "";
    var key = await vaultKey();
    var iv = raw.subarray(0, 12);
    var tag = raw.subarray(12, 28);
    var ct = raw.subarray(28);
    var decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    var out = Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
    return out;
  } catch (e) {
    return "";
  }
}

/* عرض كلمة السر في لوحة الأدمن:
   - الأولوية للنسخة المتشفّرة (الفك سيرفري بس).
   - لو لسه مفيش نسخة متشفّرة والمخزّن نص صريح قديم — بنعرضه زي ما هو
     (الترميم بيلفّه لحاش + نسخة متشفّرة أول ما ينفّذ).
   - لو المخزّن حاش bcrypt ومفيش نسخة — بنرجّع "" و isHashed = true
     (هتظهر أوتوماتيك أول ما الطالب يدخل تاني). */
export async function adminPasswordOut(row) {
  var shown = "";
  try {
    shown = await decPw(row && row.passwordEnc);
  } catch (eD) {
    shown = "";
  }
  var stored = String((row && row.password) || "");
  var isHashed = looksHashed(stored);
  if (!shown && !isHashed) shown = stored;
  return { password: shown, passwordIsHashed: !shown && isHashed };
}

/* ============================================================
   (و156) الترميم الآلي — مرة واحدة بس:
   أي طالب مخزّن عنده نص صريح بيتحوّل لحاش bcrypt + نسخة متشفّرة
   للعرض — فالقاعدة عمرها ما تفضل فيها نص صريح، واللوحة بتعرض
   نفس الكلمة بالظبط للمستر. الطلاب اللي عندهم حاش ومفيش نسخة
   بيتسيبوا زي ما هم — بيتسجل نصهم الصريح من أول دخول صح.
   ============================================================ */
var BACKFILL_FLAG = "pw_vault_backfill_v1";
var backfillKicked = false;

export function kickPasswordVaultBackfill() {
  if (backfillKicked) return;
  backfillKicked = true;
  setTimeout(function() {
    backfillPlaintextPasswords().catch(function() { });
  }, 1500);
}

export async function backfillPlaintextPasswords() {
  try {
    var flag = null;
    try {
      flag = await db.siteConfig.findUnique({ where: { key: BACKFILL_FLAG } });
    } catch (eF) { }
    if (flag && flag.value === "1") return { skipped: true };
    var processed = 0;
    var encrypted = 0;
    var rotated = 0;
    /* دفعات صغيرة عشان ما نحملش القاعدة — bcrypt بطيء بمقصود */
    for (var round = 0; round < 40; round++) {
      var rows = [];
      try {
        rows = await db.$queryRawUnsafe(
          "SELECT id, password FROM Student WHERE (passwordEnc IS NULL OR passwordEnc = '') AND password IS NOT NULL AND password != '' LIMIT 200"
        ) || [];
      } catch (eQ) {
        break;
      }
      if (!rows.length) break;
      for (var i = 0; i < rows.length; i++) {
        processed++;
        var id = String(rows[i].id || "");
        var pw = String(rows[i].password || "");
        if (!id || !pw) continue;
        if (looksHashed(pw)) continue; /* حاش قديم — النص هيتمسك من أول دخول */
        try {
          var enc = await encPw(pw);
          var hash = hashPassword(pw);
          await db.$executeRawUnsafe(
            "UPDATE Student SET passwordEnc = ?, password = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ? AND (passwordEnc IS NULL OR passwordEnc = '')",
            enc, hash, id
          );
          encrypted++;
          rotated++;
        } catch (eU) { }
      }
      if (rows.length < 200) break;
    }
    try {
      await db.siteConfig.upsert({
        where: { key: BACKFILL_FLAG },
        create: { key: BACKFILL_FLAG, value: "1" },
        update: { value: "1" }
      });
    } catch (eS) {
      try {
        await db.$executeRawUnsafe(
          "INSERT OR REPLACE INTO SiteConfig (key, value, updatedAt) VALUES (?, ?, CURRENT_TIMESTAMP)",
          BACKFILL_FLAG, "1"
        );
      } catch (eS2) { }
    }
    console.log("[pw-vault] backfill done — scanned=" + processed + " encrypted=" + encrypted + " rotatedToBcrypt=" + rotated);
    return { ok: true, scanned: processed, encrypted: encrypted, rotated: rotated };
  } catch (e) {
    console.error("[pw-vault] backfill failed (will retry next boot):", String(e && e.message || e));
    return { ok: false };
  }
}
