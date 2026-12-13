import ZAI from "z-ai-web-dev-sdk";
function calcImpactScore(type, text, hasHighEngagement = false) {
  let score = 1;
  const reasons = [];
  switch (type) {
    case "ma":
      score += 5;
      reasons.push("\u5E76\u8D2D/\u6536\u8D2D\u7C7B\u4F20\u95FB\uFF0C\u5E02\u573A\u51B2\u51FB\u6700\u5927");
      break;
    case "insider":
      score += 4;
      reasons.push("\u5185\u90E8\u4EBA\u4EA4\u6613\u4FE1\u53F7\uFF0C\u53EF\u80FD\u9884\u793A\u91CD\u5927\u52A8\u5411");
      break;
    case "analyst":
      score += 3;
      reasons.push("\u5206\u6790\u5E08\u8BC4\u7EA7\u8C03\u6574\uFF0C\u5F71\u54CD\u673A\u6784\u5B9A\u4EF7");
      break;
    case "regulatory":
      score += 3;
      reasons.push("\u76D1\u7BA1\u52A8\u6001\uFF0C\u76F4\u63A5\u5F71\u54CD\u7ECF\u8425\u5408\u89C4\u6027");
      break;
    case "earnings":
      score += 2;
      reasons.push("\u4E1A\u7EE9\u9884\u671F\u53D8\u52A8");
      break;
    default:
      score += 1;
  }
  if (/breaking|just in|alert|urgent/i.test(text)) {
    score += 2;
    reasons.push("\u7A81\u53D1\u6027\u6D88\u606F");
  }
  if (hasHighEngagement) {
    score += 2;
    reasons.push("\u5E02\u573A\u9AD8\u5EA6\u5173\u6CE8");
  }
  return { score: Math.min(10, score), reason: reasons.join("\uFF0C") };
}
async function fetchRumorNews(zai) {
  const completion = await zai.chat.completions.create({
    messages: [{
      role: "user",
      content: `\u8BF7\u83B7\u53D6\u4ECA\u65E5\u7F8E\u80A1\u5E02\u573A\u7684\u4EE5\u4E0B\u7C7B\u578B\u6700\u65B0\u8D44\u8BAF\uFF0C\u6BCF\u7C7B\u6700\u591A3\u6761\uFF1A
1. \u5E76\u8D2D\u4F20\u95FB\uFF08merger/acquisition rumors\uFF09
2. \u5185\u90E8\u4EBA\u4E70\u5356\u52A8\u6001\uFF08insider buying/selling activity\uFF09
3. \u5206\u6790\u5E08\u8BC4\u7EA7\u8C03\u6574\uFF08analyst upgrades/downgrades\uFF09
4. SEC\u8C03\u67E5\u6216\u76D1\u7BA1\u52A8\u6001
5. \u91CD\u5927\u4E1A\u7EE9\u9884\u8B66\u6216\u4E0A\u8C03

\u4EE5 JSON \u683C\u5F0F\u8FD4\u56DE\uFF0C\u7ED3\u6784\uFF1A
[{
  "type": "ma|insider|analyst|regulatory|earnings",
  "ticker": "\u80A1\u7968\u4EE3\u7801\u6216null",
  "headline": "\u6807\u9898",
  "source": "\u6765\u6E90",
  "sentiment": "positive|negative|neutral",
  "date": "YYYY-MM-DD"
}]
\u53EA\u8FD4\u56DE JSON\uFF0C\u4ECA\u65E5\u6216\u8FD12\u65E5\u5185\u7684\u6700\u65B0\u4FE1\u606F\uFF0C\u4E0D\u5F97\u634F\u9020\u3002`
    }],
    thinking: { type: "disabled" }
  });
  return completion.choices[0]?.message?.content ?? "[]";
}
async function extractRumors(zai, rawNews) {
  try {
    const parsed = JSON.parse(rawNews.replace(/```json|```/g, "").trim());
    return parsed.map((item) => {
      const type = item.type ?? "general";
      const text = item.headline ?? "";
      const { score, reason } = calcImpactScore(type, text);
      return {
        type,
        ticker: item.ticker ?? null,
        headline: text,
        source: item.source ?? "finance",
        impactScore: score,
        impactReason: reason,
        sentiment: item.sentiment ?? "neutral",
        date: item.date ?? (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
      };
    }).sort((a, b) => b.impactScore - a.impactScore);
  } catch {
    return [];
  }
}
function aggregateTopTickers(rumors) {
  const counts = {};
  for (const r of rumors) {
    if (r.ticker) {
      counts[r.ticker] = (counts[r.ticker] ?? 0) + 1;
    }
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([ticker, count]) => ({ ticker, count }));
}
export async function scanRumors() {
  const zai = await ZAI.create();
  const scannedAt = (/* @__PURE__ */ new Date()).toISOString();
  let rumors = [];
  try {
    const rawNews = await fetchRumorNews(zai);
    rumors = await extractRumors(zai, rawNews);
  } catch (err) {
    console.error("[scanRumors] \u5931\u8D25:", err.message);
  }
  const topTickers = aggregateTopTickers(rumors);
  const maCount = rumors.filter((r) => r.type === "ma").length;
  const insiderCount = rumors.filter((r) => r.type === "insider").length;
  const analystCount = rumors.filter((r) => r.type === "analyst").length;
  const summary = rumors.length === 0 ? "\u4ECA\u65E5\u6682\u65E0\u91CD\u5927\u4F20\u95FB\u6216\u65E9\u671F\u4FE1\u53F7\u3002" : `\u5171\u626B\u63CF\u5230 ${rumors.length} \u6761\u4FE1\u53F7\uFF1A\u5E76\u8D2D\u4F20\u95FB ${maCount} \u6761\uFF0C\u5185\u90E8\u4EBA\u52A8\u6001 ${insiderCount} \u6761\uFF0C\u5206\u6790\u5E08\u8C03\u6574 ${analystCount} \u6761\u3002${topTickers.length > 0 ? `\u6700\u53D7\u5173\u6CE8\uFF1A${topTickers.slice(0, 3).map((t) => `$${t.ticker}`).join("\u3001")}\u3002` : ""}`;
  return { scannedAt, rumors, topTickers, summary };
}
export function formatRumorMarkdown(result) {
  const typeLabel = {
    ma: "\u{1F3E2} \u5E76\u8D2D\u4F20\u95FB",
    insider: "\u{1F454} \u5185\u90E8\u4EBA\u52A8\u6001",
    analyst: "\u{1F4CA} \u5206\u6790\u5E08\u8C03\u6574",
    regulatory: "\u2696\uFE0F \u76D1\u7BA1\u52A8\u6001",
    earnings: "\u{1F4C8} \u4E1A\u7EE9\u9884\u671F",
    general: "\u{1F4F0} \u5E02\u573A\u4FE1\u53F7"
  };
  const sentimentEmoji = {
    positive: "\u{1F7E2}",
    negative: "\u{1F534}",
    neutral: "\u26AA"
  };
  let md = `## \u{1F52E} \u4F20\u95FB\u4E0E\u65E9\u671F\u4FE1\u53F7\u626B\u63CF
**\u626B\u63CF\u65F6\u95F4\uFF1A** ${new Date(result.scannedAt).toLocaleString("zh-CN")}
**${result.summary}**

`;
  if (result.rumors.length === 0) {
    md += "_\u4ECA\u65E5\u6682\u65E0\u91CD\u5927\u4F20\u95FB\u3002_\n";
    return md;
  }
  const grouped = {};
  for (const r of result.rumors) {
    if (!grouped[r.type]) grouped[r.type] = [];
    grouped[r.type].push(r);
  }
  for (const [type, items] of Object.entries(grouped)) {
    md += `### ${typeLabel[type] ?? type}

`;
    for (const item of items.slice(0, 3)) {
      md += `**[\u51B2\u51FB ${item.impactScore}/10]** ${sentimentEmoji[item.sentiment]} ${item.headline}
`;
      if (item.ticker) md += `> \u76F8\u5173\u6807\u7684\uFF1A$${item.ticker}
`;
      md += `> \u6765\u6E90\uFF1A${item.source}\u3000\uFF5C\u3000${item.date}\u3000\uFF5C\u3000${item.impactReason}

`;
    }
  }
  if (result.topTickers.length > 0) {
    md += `### \u{1F4CA} \u4F20\u95FB\u70ED\u5EA6\u6392\u884C
`;
    md += result.topTickers.map(
      (t) => `- $${t.ticker}\uFF1A\u88AB\u63D0\u53CA ${t.count} \u6B21`
    ).join("\n");
    md += "\n";
  }
  return md;
}
