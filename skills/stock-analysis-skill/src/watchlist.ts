import ZAI from "z-ai-web-dev-sdk";
const STORAGE_KEY = "watchlist-data";
async function loadWatchlist() {
  try {
    const result = await window.storage?.get(STORAGE_KEY);
    if (result?.value) return JSON.parse(result.value);
  } catch {
  }
  return [];
}
async function saveWatchlist(items) {
  try {
    await window.storage?.set(STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.error("[watchlist] \u4FDD\u5B58\u5931\u8D25:", err.message);
  }
}
async function fetchCurrentPrice(ticker) {
  try {
    const zai = await ZAI.create();
    const completion = await zai.chat.completions.create({
      messages: [{
        role: "user",
        content: `\u67E5\u8BE2 ${ticker} \u5F53\u524D\u80A1\u4EF7\uFF0C\u53EA\u8FD4\u56DE\u4E00\u4E2A JSON\uFF1A{"price": \u6570\u5B57}\uFF0C\u4E0D\u8981\u5176\u4ED6\u5185\u5BB9\u3002`
      }],
      thinking: { type: "disabled" }
    });
    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
    return typeof parsed.price === "number" ? parsed.price : null;
  } catch {
    return null;
  }
}
function detectMarket(code) {
  if (/^\d{6}$/.test(code)) return "CN";
  if (/^\d{4,5}\.HK$/i.test(code)) return "HK";
  return "US";
}
export async function addToWatchlist(ticker, opts = {}) {
  ticker = ticker.toUpperCase();
  const currentPrice = await fetchCurrentPrice(ticker);
  if (currentPrice === null) {
    return { success: false, action: "error", message: `\u65E0\u6CD5\u83B7\u53D6 ${ticker} \u7684\u4EF7\u683C\uFF0C\u8BF7\u786E\u8BA4\u4EE3\u7801\u6B63\u786E` };
  }
  const watchlist = await loadWatchlist();
  const existingIdx = watchlist.findIndex((i) => i.ticker === ticker);
  if (existingIdx >= 0) {
    const existing = watchlist[existingIdx];
    if (opts.targetPrice !== void 0) existing.targetPrice = opts.targetPrice;
    if (opts.stopPrice !== void 0) existing.stopPrice = opts.stopPrice;
    if (opts.alertOnSignal !== void 0) existing.alertOnSignal = opts.alertOnSignal;
    if (opts.notes !== void 0) existing.notes = opts.notes;
    watchlist[existingIdx] = existing;
    await saveWatchlist(watchlist);
    return { success: true, action: "updated", message: `\u5DF2\u66F4\u65B0 ${ticker} \u7684\u81EA\u9009\u80A1\u8BBE\u7F6E`, item: existing };
  }
  const item = {
    ticker,
    market: detectMarket(ticker),
    addedAt: (/* @__PURE__ */ new Date()).toISOString(),
    priceAtAdd: currentPrice,
    targetPrice: opts.targetPrice ?? null,
    stopPrice: opts.stopPrice ?? null,
    alertOnSignal: opts.alertOnSignal ?? false,
    lastSignal: null,
    lastCheck: null,
    notes: opts.notes ?? null
  };
  watchlist.push(item);
  await saveWatchlist(watchlist);
  const alertDesc = [
    opts.targetPrice ? `\u76EE\u6807\u4EF7 $${opts.targetPrice}` : null,
    opts.stopPrice ? `\u6B62\u635F\u4EF7 $${opts.stopPrice}` : null,
    opts.alertOnSignal ? "\u4FE1\u53F7\u53D8\u5316\u63D0\u9192" : null
  ].filter(Boolean).join("\uFF0C");
  return {
    success: true,
    action: "added",
    message: `\u5DF2\u6DFB\u52A0 ${ticker} \u5230\u81EA\u9009\u80A1\uFF08\u5F53\u524D\u4EF7 $${currentPrice}${alertDesc ? `\uFF0C\u8BBE\u7F6E\u4E86\uFF1A${alertDesc}` : ""}\uFF09`,
    item
  };
}
export async function removeFromWatchlist(ticker) {
  ticker = ticker.toUpperCase();
  const watchlist = await loadWatchlist();
  const filtered = watchlist.filter((i) => i.ticker !== ticker);
  if (filtered.length === watchlist.length) {
    return { success: false, message: `${ticker} \u4E0D\u5728\u81EA\u9009\u80A1\u5217\u8868\u4E2D` };
  }
  await saveWatchlist(filtered);
  return { success: true, message: `\u5DF2\u4ECE\u81EA\u9009\u80A1\u4E2D\u5220\u9664 ${ticker}` };
}
export async function listWatchlist() {
  const watchlist = await loadWatchlist();
  if (!watchlist.length) return { items: [], count: 0 };
  const items = await Promise.all(watchlist.map(async (item) => {
    const currentPrice = await fetchCurrentPrice(item.ticker);
    const changePct = currentPrice && item.priceAtAdd ? parseFloat(((currentPrice - item.priceAtAdd) / item.priceAtAdd * 100).toFixed(2)) : null;
    const toTargetPct = currentPrice && item.targetPrice ? parseFloat(((item.targetPrice - currentPrice) / currentPrice * 100).toFixed(2)) : null;
    const toStopPct = currentPrice && item.stopPrice ? parseFloat(((item.stopPrice - currentPrice) / currentPrice * 100).toFixed(2)) : null;
    return { ...item, currentPrice, changePct, toTargetPct, toStopPct };
  }));
  return { items, count: items.length };
}
export async function checkAlerts(currentSignals) {
  const watchlist = await loadWatchlist();
  const alerts = [];
  const now = (/* @__PURE__ */ new Date()).toISOString();
  for (const item of watchlist) {
    const currentPrice = await fetchCurrentPrice(item.ticker);
    if (currentPrice === null) continue;
    if (item.targetPrice && currentPrice >= item.targetPrice) {
      alerts.push({
        ticker: item.ticker,
        alertType: "target_hit",
        message: `\u{1F3AF} ${item.ticker} \u5DF2\u89E6\u8FBE\u76EE\u6807\u4EF7\uFF01\u5F53\u524D $${currentPrice.toFixed(2)} \u2265 \u76EE\u6807 $${item.targetPrice}`,
        currentPrice,
        triggerValue: item.targetPrice,
        timestamp: now
      });
    }
    if (item.stopPrice && currentPrice <= item.stopPrice) {
      alerts.push({
        ticker: item.ticker,
        alertType: "stop_hit",
        message: `\u{1F6D1} ${item.ticker} \u5DF2\u89E6\u8FBE\u6B62\u635F\u4EF7\uFF01\u5F53\u524D $${currentPrice.toFixed(2)} \u2264 \u6B62\u635F $${item.stopPrice}`,
        currentPrice,
        triggerValue: item.stopPrice,
        timestamp: now
      });
    }
    if (item.alertOnSignal && currentSignals?.[item.ticker]) {
      const newSignal = currentSignals[item.ticker];
      if (item.lastSignal && newSignal !== item.lastSignal) {
        alerts.push({
          ticker: item.ticker,
          alertType: "signal_change",
          message: `\u{1F4CA} ${item.ticker} \u4FE1\u53F7\u53D8\u5316\uFF1A${item.lastSignal} \u2192 ${newSignal}`,
          currentPrice,
          triggerValue: `${item.lastSignal} \u2192 ${newSignal}`,
          timestamp: now
        });
      }
      item.lastSignal = newSignal;
    }
    item.lastCheck = now;
  }
  await saveWatchlist(watchlist);
  return { alerts, count: alerts.length };
}
export function formatWatchlistMarkdown(data) {
  if (data.count === 0) {
    return `## \u{1F4CB} \u81EA\u9009\u80A1\u5217\u8868

_\u81EA\u9009\u80A1\u4E3A\u7A7A\u3002\u4F7F\u7528 \`/stock_watch AAPL\` \u6DFB\u52A0\u80A1\u7968\u3002_
`;
  }
  let md = `## \u{1F4CB} \u81EA\u9009\u80A1\u5217\u8868\uFF08\u5171 ${data.count} \u53EA\uFF09

`;
  md += `| \u4EE3\u7801 | \u5F53\u524D\u4EF7 | \u8F83\u4E70\u5165 | \u76EE\u6807\u4EF7 | \u6B62\u635F\u4EF7 | \u8DDD\u76EE\u6807 | \u6700\u65B0\u4FE1\u53F7 |
`;
  md += `|------|--------|--------|--------|--------|--------|----------|
`;
  for (const item of data.items) {
    const price = item.currentPrice ? `$${item.currentPrice.toFixed(2)}` : "\u6682\u7F3A";
    const change = item.changePct !== null ? `${item.changePct > 0 ? "\u{1F7E2}+" : "\u{1F534}"}${item.changePct.toFixed(2)}%` : "\u2014";
    const target = item.targetPrice ? `$${item.targetPrice}` : "\u2014";
    const stop = item.stopPrice ? `$${item.stopPrice}` : "\u2014";
    const toTarget = item.toTargetPct !== null ? `${item.toTargetPct > 0 ? "+" : ""}${item.toTargetPct.toFixed(1)}%` : "\u2014";
    const signal = item.lastSignal ?? "\u2014";
    md += `| ${item.ticker} | ${price} | ${change} | ${target} | ${stop} | ${toTarget} | ${signal} |
`;
  }
  const triggered = data.items.filter(
    (i) => i.targetPrice && i.currentPrice && i.currentPrice >= i.targetPrice || i.stopPrice && i.currentPrice && i.currentPrice <= i.stopPrice
  );
  if (triggered.length > 0) {
    md += `
### \u26A1 \u5DF2\u89E6\u53D1\u63D0\u9192
`;
    for (const item of triggered) {
      if (item.targetPrice && item.currentPrice && item.currentPrice >= item.targetPrice) {
        md += `- \u{1F3AF} **${item.ticker}** \u5DF2\u8FBE\u76EE\u6807\u4EF7 $${item.targetPrice}
`;
      }
      if (item.stopPrice && item.currentPrice && item.currentPrice <= item.stopPrice) {
        md += `- \u{1F6D1} **${item.ticker}** \u5DF2\u89E6\u6B62\u635F $${item.stopPrice}
`;
      }
    }
  }
  return md;
}
export function formatAlertsMarkdown(result) {
  if (result.count === 0) {
    return `## \u{1F514} \u81EA\u9009\u80A1\u63D0\u9192\u68C0\u67E5

_\u5F53\u524D\u6CA1\u6709\u89E6\u53D1\u4EFB\u4F55\u63D0\u9192\u3002_
`;
  }
  let md = `## \u{1F514} \u81EA\u9009\u80A1\u63D0\u9192\uFF08${result.count} \u6761\u89E6\u53D1\uFF09

`;
  for (const alert of result.alerts) {
    md += `- ${alert.message}
`;
  }
  return md;
}
