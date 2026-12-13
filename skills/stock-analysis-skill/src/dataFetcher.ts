import ZAI from "z-ai-web-dev-sdk";
export function detectMarket(code) {
  if (/^\d{6}$/.test(code)) return "CN";
  if (/^\d{4,5}\.HK$/i.test(code)) return "HK";
  return "US";
}
const MARKET_LABEL = {
  CN: "A\u80A1",
  HK: "\u6E2F\u80A1",
  US: "\u7F8E\u80A1"
};
export async function fetchStockData(code, mode = "full") {
  const market = detectMarket(code);
  const zai = await ZAI.create();
  const prompt = mode === "quote" ? `\u67E5\u8BE2 ${code}\uFF08${MARKET_LABEL[market]}\uFF09\u5B9E\u65F6\u80A1\u4EF7\uFF0C\u53EA\u8FD4\u56DE JSON\uFF0C\u5B57\u6BB5\uFF1A
       name, price, prev_close, change_pct, change_amount, volume, amount, turnover, volume_ratio, market_cap, pe_ttm, pb\u3002` : `\u83B7\u53D6 ${code}\uFF08${MARKET_LABEL[market]}\uFF09\u5B8C\u6574\u80A1\u7968\u6570\u636E\uFF0C\u53EA\u8FD4\u56DE JSON\uFF0C\u5305\u542B\uFF1A
       name, price, prev_close, open, high, low, change_pct, change_amount, amplitude,
       volume, amount, turnover, volume_ratio, market_cap, pe_ttm, pb, high_52w, low_52w, dividend_yield,
       ma5, ma10, ma20, bias_pct\uFF08\u76F8\u5BF9MA20\u4E56\u79BB\u7387%\uFF09,
       trend\uFF08"\u591A\u5934\u6392\u5217"/"\u7A7A\u5934\u6392\u5217"/"\u9707\u8361\u6574\u7406"\uFF09, overbought_warning\uFF08bias_pct>5\u5219true\uFF09,
       support\uFF08\u652F\u6491\u4F4D\uFF09, resistance\uFF08\u538B\u529B\u4F4D\uFF09, rsi,
       kline_recent_10\uFF08\u6700\u8FD110\u65E5\uFF0C\u6BCF\u9879\u542B date/open/close/high/low/volume\uFF09,
       profit_ratio\uFF08\u83B7\u5229\u6BD4\u4F8B%\uFF09, avg_cost\uFF08\u5E73\u5747\u6210\u672C\uFF09, chip_concentration\uFF08\u7B79\u7801\u96C6\u4E2D\u5EA6\uFF09,
       roe, gross_margin, net_margin, debt_ratio, eps, revenue_growth,
       main_net\uFF08\u4E3B\u529B\u51C0\u6D41\u5165\u91D1\u989D\uFF09, main_net_pct\uFF08\u4E3B\u529B\u51C0\u6D41\u5165\u5360\u6BD4%\uFF09\u3002
       \u7F3A\u5931\u5B57\u6BB5\u586B null\uFF0C\u4E0D\u5F97\u634F\u9020\u3002`;
  try {
    const completion = await zai.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      thinking: { type: "disabled" }
    });
    const raw = completion.choices[0]?.message?.content ?? "";
    const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
    return { code, market, timestamp: (/* @__PURE__ */ new Date()).toISOString(), ...parsed };
  } catch (err) {
    return { code, market, timestamp: (/* @__PURE__ */ new Date()).toISOString(), error: err.message };
  }
}
export async function fetchMultipleStocks(codes, mode = "full") {
  const results = [];
  for (let i = 0; i < codes.length; i++) {
    results.push(await fetchStockData(codes[i], mode));
    if (i < codes.length - 1) await new Promise((r) => setTimeout(r, 300));
  }
  return results;
}
export async function fetchGlobalMacro() {
  const zai = await ZAI.create();
  try {
    const completion = await zai.chat.completions.create({
      messages: [{
        role: "user",
        content: `\u8BF7\u83B7\u53D6\u4ECA\u65E5\u5168\u7403\u5E02\u573A\u5173\u952E\u4FE1\u606F\uFF0C\u7B80\u6D01 Markdown \u8F93\u51FA\uFF0C\u5305\u542B\uFF1A
- \u7F8E\u80A1\u4E09\u5927\u6307\u6570\u6628\u6536\u6DA8\u8DCC\uFF08\u9053\u6307/\u7EB3\u6307/\u6807\u666E\uFF09
- \u7F8E\u5143\u6307\u6570\u3001\u4EBA\u6C11\u5E01\u6C47\u7387\u52A8\u5411
- \u9EC4\u91D1\u3001\u539F\u6CB9\u6700\u65B0\u4EF7\u683C
- \u7F8E\u8054\u50A8\u6700\u65B0\u653F\u7B56\u52A8\u5411\uFF08\u5982\u6709\uFF09
- \u5F71\u54CD A\u80A1/\u6E2F\u80A1\u76841-2\u6761\u5173\u952E\u5B8F\u89C2\u4E8B\u4EF6
\u63A7\u5236\u5728150\u5B57\u4EE5\u5185\u3002`
      }],
      thinking: { type: "disabled" }
    });
    return completion.choices[0]?.message?.content ?? "\u5168\u7403\u5B8F\u89C2\u6570\u636E\u83B7\u53D6\u5931\u8D25";
  } catch (err) {
    return `\u5168\u7403\u5B8F\u89C2\u6570\u636E\u83B7\u53D6\u5931\u8D25\uFF1A${err.message}`;
  }
}
export async function fetchMarketOverview() {
  const zai = await ZAI.create();
  try {
    const completion = await zai.chat.completions.create({
      messages: [{
        role: "user",
        content: `\u8BF7\u83B7\u53D6\u4ECA\u65E5 A\u80A1\u5927\u76D8\u6570\u636E\uFF0CMarkdown \u8F93\u51FA\uFF0C\u5305\u542B\uFF1A
- \u4E0A\u8BC1/\u6DF1\u8BC1/\u521B\u4E1A\u677F/\u79D1\u521B50 \u6700\u65B0\u70B9\u4F4D\u548C\u6DA8\u8DCC\u5E45
- \u4ECA\u65E5\u4E0A\u6DA8/\u4E0B\u8DCC/\u6DA8\u505C/\u8DCC\u505C\u5BB6\u6570\uFF0C\u6210\u4EA4\u989D
- \u9886\u6DA8\u677F\u5757 TOP3 \u548C\u9886\u8DCC\u677F\u5757 TOP3
- \u5317\u5411\u8D44\u91D1\u51C0\u6D41\u5165
- \u4E00\u53E5\u8BDD\u540E\u5E02\u5C55\u671B\u548C\u4ED3\u4F4D\u7B56\u7565
\u63A7\u5236\u5728200\u5B57\u4EE5\u5185\u3002`
      }],
      thinking: { type: "disabled" }
    });
    return completion.choices[0]?.message?.content ?? "\u5927\u76D8\u6570\u636E\u83B7\u53D6\u5931\u8D25";
  } catch (err) {
    return `\u5927\u76D8\u6570\u636E\u83B7\u53D6\u5931\u8D25\uFF1A${err.message}`;
  }
}
export function validateStockData(data) {
  const warnings = [];
  if (data.error) return { valid: false, warnings: [`\u6570\u636E\u83B7\u53D6\u5931\u8D25\uFF1A${data.error}`] };
  if (!data.price) warnings.push("\u4EF7\u683C\u6570\u636E\u7F3A\u5931");
  if (!data.ma5 && !data.ma20) warnings.push("\u6280\u672F\u9762\u6570\u636E\u7F3A\u5931");
  if (data.overbought_warning) warnings.push(`\u26A0\uFE0F \u4E56\u79BB\u7387 ${data.bias_pct}% \u8D85\u8FC75%\uFF0C\u4E25\u7981\u8FFD\u9AD8`);
  if (!data.roe && !data.pe_ttm) warnings.push("\u57FA\u672C\u9762\u6570\u636E\u4E0D\u5B8C\u6574");
  return { valid: !!data.price, warnings };
}
