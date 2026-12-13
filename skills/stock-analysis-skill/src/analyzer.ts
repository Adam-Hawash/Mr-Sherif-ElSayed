import ZAI from "z-ai-web-dev-sdk";
import { validateStockData } from "./dataFetcher";
import { analyzeDividend, formatDividendMarkdown } from "./dividend";
const MARKET_LABEL = { CN: "A\u80A1", HK: "\u6E2F\u80A1", US: "\u7F8E\u80A1" };
function buildDashboardPrompt(data, position, warnings) {
  const warningBlock = warnings.length > 0 ? `\u26A0\uFE0F \u6570\u636E\u9884\u8B66\uFF08\u5FC5\u987B\u5728\u62A5\u544A\u4E2D\u4F53\u73B0\uFF09\uFF1A
${warnings.map((w) => `- ${w}`).join("\n")}

` : "";
  const positionBlock = position ? position.status === "holding" ? `\u7528\u6237\u6301\u4ED3\uFF1A\u6301\u4ED3\u4E2D\uFF0C\u6210\u672C\u4EF7 ${position.cost ?? "\u672A\u77E5"} \u5143${position.shares ? `\uFF0C${position.shares} \u80A1` : ""}\u3002\u8BF7\u7ED9\u51FA\u76C8\u4E8F\u5206\u6790\u548C\u9488\u5BF9\u6027\u5EFA\u8BAE\u3002` : `\u7528\u6237\u6301\u4ED3\uFF1A\u5F53\u524D\u7A7A\u4ED3\u3002` : `\u7528\u6237\u6301\u4ED3\uFF1A\u672A\u63D0\u4F9B\uFF08\u8BF7\u540C\u65F6\u7ED9\u51FA\u7A7A\u4ED3\u8005\u548C\u6301\u4ED3\u8005\u4E24\u5957\u5EFA\u8BAE\uFF09\u3002`;
  return `${warningBlock}${positionBlock}

\u80A1\u7968\u6570\u636E\uFF1A
\`\`\`json
${JSON.stringify(data, null, 2)}
\`\`\`

\u8BF7\u8F93\u51FA\u4EE5\u4E0B\u683C\u5F0F\u7684\u5B8C\u6574\u51B3\u7B56\u4EEA\u8868\u76D8\uFF08\u4E25\u683C\u6309\u7ED3\u6784\uFF0C\u4E0D\u589E\u5220\u7AE0\u8282\uFF09\uFF1A

---

## \u51B3\u7B56\u4EEA\u8868\u76D8 \xB7 {\u540D\u79F0}({\u4EE3\u7801}) \xB7 {\u5E02\u573A}

---

### \u{1F4F0} \u91CD\u8981\u4FE1\u606F\u901F\u89C8
**\u{1F4AD} \u8206\u60C5\u60C5\u7EEA\uFF1A** \u4E00\u53E5\u8BDD\u63CF\u8FF0
**\u{1F4CA} \u4E1A\u7EE9\u9884\u671F\uFF1A** \u7ED3\u5408 PE/ROE/\u884C\u4E1A\u7B80\u8FF0\uFF0C\u6570\u636E\u7F3A\u5931\u6807"\u6682\u7F3A"
**\u{1F6A8} \u98CE\u9669\u8B66\u62A5\uFF1A**
- \u98CE\u96691\uFF08\u6280\u672F\u9762\u6216\u5B8F\u89C2\uFF09
- \u98CE\u96692\uFF08\u57FA\u672C\u9762\u6216\u884C\u4E1A\uFF09
**\u2728 \u5229\u597D\u50AC\u5316\uFF1A**
- \u5229\u597D1\uFF08\u6280\u672F\u9762\uFF09
- \u5229\u597D2\uFF08\u57FA\u672C\u9762\u6216\u884C\u4E1A\uFF09
**\u{1F4E2} \u6700\u65B0\u52A8\u6001\uFF1A** \u7ED3\u5408\u884C\u4E1A\u80CC\u666F\uFF0C\u8865\u51451\u6761\u5173\u952E\u4FE1\u606F

---

### \u{1F4CC} \u6838\u5FC3\u7ED3\u8BBA
**[emoji] \u7ED3\u8BBA\uFF1A\u5F3A\u70C8\u4E70\u5165 / \u4E70\u5165 / \u89C2\u671B / \u5356\u51FA**\uFF08\u56DB\u9009\u4E00\uFF0C\u4E56\u79BB\u7387>5%\u4E0D\u5F97\u4E3A\u4E70\u5165\uFF09
**\u{1F4AC} \u4E00\u53E5\u8BDD\u51B3\u7B56\uFF1A** \u6838\u5FC3\u903B\u8F91
**\u23F0 \u65F6\u6548\u6027\uFF1A** \u7ACB\u5373\u884C\u52A8 / \u4ECA\u65E5\u5185 / \u4E0D\u6025

\uFF08\u6839\u636E\u6301\u4ED3\u72B6\u6001\u8F93\u51FA\uFF09
- **\u{1F195} \u7A7A\u4ED3\u8005\uFF1A** \u662F\u5426\u8FDB\u573A\u3001\u5EFA\u4ED3\u70B9\u4F4D\u3001\u4ED3\u4F4D\u6BD4\u4F8B
- **\u{1F4BC} \u6301\u4ED3\u8005\uFF1A** \u6301\u6709/\u52A0\u4ED3/\u51CF\u4ED3/\u6B62\u635F\u5EFA\u8BAE${position?.status === "holding" && position.cost ? "\uFF0C\u542B\u6210\u672C\u76C8\u4E8F\u5206\u6790" : ""}

---

### \u{1F4C8} \u5F53\u65E5\u884C\u60C5
\u5217\u51FA\uFF1A\u6536\u76D8\u4EF7\u3001\u6628\u6536\u3001\u5F00\u76D8\u3001\u6700\u9AD8\u3001\u6700\u4F4E\u3001\u6DA8\u8DCC\u5E45\u3001\u6DA8\u8DCC\u989D\u3001\u632F\u5E45\u3001\u6210\u4EA4\u91CF\u3001\u6210\u4EA4\u989D\uFF08\u7F3A\u5931\u6807"\u6682\u7F3A"\uFF09

---

### \u{1F4CA} \u6570\u636E\u900F\u89C6

**\u6280\u672F\u9762\uFF1A**
\u8868\u683C\uFF08\u6307\u6807 | \u6570\u503C | \u89E3\u8BFB\uFF09\uFF1AMA5\u3001MA10\u3001MA20\u3001\u4E56\u79BB\u7387(BIAS20)\u3001RSI\uFF08\u5982\u6709\uFF09\u3001\u652F\u6491\u4F4D\u3001\u538B\u529B\u4F4D
\u7ED3\u8BBA\uFF1A\u5747\u7EBF\u72B6\u6001 + \u8D8B\u52BF\u5F3A\u5EA6\uFF08xx/100\uFF09

**\u57FA\u672C\u9762\uFF08\u6CE8\u660E\u62A5\u544A\u671F\uFF09\uFF1A**
\u8868\u683C\uFF08\u6307\u6807 | \u6570\u503C | \u884C\u4E1A\u5BF9\u6BD4\uFF09\uFF1AROE\u3001\u6BDB\u5229\u7387\u3001\u51C0\u5229\u7387\u3001\u8D44\u4EA7\u8D1F\u503A\u7387\u3001PE\u3001PB
\u6570\u636E\u7F3A\u5931\u6807"\u6682\u7F3A"\uFF0C\u4E0D\u5F97\u634F\u9020

**\u8D44\u91D1\u9762\uFF1A**\uFF08A\u80A1/\u6E2F\u80A1\u9002\u7528\uFF0C\u7F8E\u80A1\u53EF\u7565\uFF09
- \u4E3B\u529B\u51C0\u6D41\u5165\uFF1A\u91D1\u989D\uFF08\u5360\u6BD4%\uFF09\uFF0C\u4E00\u53E5\u8BDD\u89E3\u8BFB
- \u7B79\u7801\uFF1A\u83B7\u5229\u6BD4\u4F8B | \u5E73\u5747\u6210\u672C | \u96C6\u4E2D\u5EA6

---

### \u{1F3AF} \u4F5C\u6218\u8BA1\u5212

| \u70B9\u4F4D\u7C7B\u578B | \u4EF7\u683C | \u8BF4\u660E |
|---------|------|------|
| \u{1F3AF} \u7406\u60F3\u4E70\u5165 | xxx | |
| \u{1F535} \u6B21\u4F18\u4E70\u5165 | xxx | |
| \u{1F6D1} \u6B62\u635F\u4F4D   | xxx | |
| \u{1F38A} \u76EE\u6807\u4F4D   | xxx | |

**\u{1F4B0} \u4ED3\u4F4D\u5EFA\u8BAE\uFF1A** x\u6210
**\u5EFA\u4ED3\u7B56\u7565\uFF1A** \u5206\u6279\u7B56\u7565
**\u98CE\u63A7\u7B56\u7565\uFF1A** \u6B62\u635F\u7EAA\u5F8B

---

### \u2705 \u68C0\u67E5\u6E05\u5355
- \u2705/\u26A0\uFE0F/\u274C \u5747\u7EBF\u72B6\u6001
- \u2705/\u26A0\uFE0F/\u274C \u4E56\u79BB\u7387\u5B89\u5168\uFF08<5%\uFF09
- \u2705/\u26A0\uFE0F/\u274C \u91CF\u80FD\u914D\u5408
- \u2705/\u26A0\uFE0F/\u274C \u4F30\u503C\u5408\u7406
- \u2705/\u26A0\uFE0F/\u274C \u8D44\u91D1\u6D41\u5411
- \u2705/\u26A0\uFE0F/\u274C \u7B79\u7801\u5065\u5EB7

**\u7EFC\u5408\u7ED3\u8BBA\uFF1A** \u4E00\u53E5\u8BDD\u603B\u7ED3\u5F53\u524D\u72B6\u6001\u548C\u5EFA\u8BAE\u3002

---
*\u4EE5\u4E0A\u5206\u6790\u4EC5\u4F9B\u53C2\u8003\uFF0C\u4E0D\u6784\u6210\u6295\u8D44\u5EFA\u8BAE\uFF0C\u636E\u6B64\u64CD\u4F5C\u98CE\u9669\u81EA\u62C5\u3002*`;
}
function buildReportPrompt(data, position) {
  const positionBlock = position?.status === "holding" ? `\u7528\u6237\u6301\u4ED3\u6210\u672C\uFF1A${position.cost ?? "\u672A\u77E5"}` : "\u7528\u6237\u5F53\u524D\u7A7A\u4ED3";
  return `${positionBlock}

\u80A1\u7968\u6570\u636E\uFF1A
\`\`\`json
${JSON.stringify(data, null, 2)}
\`\`\`

\u8BF7\u751F\u6210\u7ED3\u6784\u5316\u7814\u62A5\uFF1A

\u3010\u7814\u7A76\u62A5\u544A\u3011{\u540D\u79F0}({\u4EE3\u7801}) \xB7 {\u5E02\u573A} \xB7 {\u65E5\u671F}

\u4E00\u3001\u6295\u8D44\u7ED3\u8BBA\uFF08\u4E70\u5165/\u5F3A\u70C8\u4E70\u5165/\u89C2\u671B/\u5356\u51FA\uFF0C\u542B\u76EE\u6807\u4EF7\u3001\u6B62\u635F\u4EF7\uFF0C\u5206\u7A7A\u4ED3/\u6301\u4ED3\u4E24\u5957\u5EFA\u8BAE\uFF09
\u4E8C\u3001\u91CD\u8981\u4FE1\u606F\u901F\u89C8\uFF08\u8206\u60C5/\u4E1A\u7EE9\u9884\u671F/\u98CE\u9669/\u5229\u597D/\u6700\u65B0\u52A8\u6001\uFF09
\u4E09\u3001\u6570\u636E\u900F\u89C6\uFF08\u6280\u672F\u9762/\u57FA\u672C\u9762/\u8D44\u91D1\u9762\uFF09
\u56DB\u3001\u4F5C\u6218\u8BA1\u5212\uFF08\u70B9\u4F4D\u8868/\u4ED3\u4F4D/\u6301\u4ED3\u5468\u671F\uFF09
\u4E94\u3001\u98CE\u9669\u63D0\u793A\uFF082-3\u6761\uFF09

\u514D\u8D23\u58F0\u660E\uFF1A\u672C\u62A5\u544A\u7531AI\u8F85\u52A9\u751F\u6210\uFF0C\u4EC5\u4F9B\u53C2\u8003\uFF0C\u4E0D\u6784\u6210\u6295\u8D44\u5EFA\u8BAE\uFF0C\u636E\u6B64\u64CD\u4F5C\u98CE\u9669\u81EA\u62C5\u3002`;
}
function extractVerdict(text) {
  const patterns = [
    /结论[：:]\s*[💚🟢🟡🔴⚪]?\s*(强烈买入|买入|观望|卖出)/,
    /核心结论[：:]\s*[💚🟢🟡🔴⚪]?\s*(强烈买入|买入|观望|卖出)/,
    /\*\*(强烈买入|买入|观望|卖出)\*\*/
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[1];
  }
  return "\u89C2\u671B";
}
export async function analyzeStock(data, outputFormat = "markdown", position, includeDividend = false) {
  const { valid, warnings } = validateStockData(data);
  const name = data.name ?? data.code;
  if (!valid) {
    return {
      code: data.code,
      market: data.market,
      name,
      verdict: "\u89C2\u671B",
      analysis: `## \u26A0\uFE0F \u6570\u636E\u83B7\u53D6\u5931\u8D25

${data.code} \u6570\u636E\u65E0\u6CD5\u83B7\u53D6\uFF08${data.error ?? "\u672A\u77E5\u9519\u8BEF"}\uFF09\uFF0C\u5EFA\u8BAE\u624B\u52A8\u6838\u5B9E\u3002`,
      warnings,
      outputFormat,
      generatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const zai = await ZAI.create();
  const userPrompt = outputFormat === "markdown" ? buildDashboardPrompt(data, position, warnings) : buildReportPrompt(data, position);
  let analysisText = "\u26A0\uFE0F LLM \u672A\u8FD4\u56DE\u5185\u5BB9\uFF0C\u8BF7\u91CD\u8BD5\u3002";
  try {
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "system", content: `\u4F60\u662F\u4E00\u4F4D\u8D44\u6DF1${MARKET_LABEL[data.market]}\u80A1\u7968\u5206\u6790\u5E08\u3002\u6570\u636E\u7F3A\u5931\u6807"\u6682\u7F3A"\uFF0C\u4E25\u7981\u634F\u9020\u3002\u4E56\u79BB\u7387>5%\u4E0D\u5F97\u5EFA\u8BAE\u4E70\u5165\u3002\u7ED3\u8BBA\u56DB\u9009\u4E00\uFF1A\u5F3A\u70C8\u4E70\u5165/\u4E70\u5165/\u89C2\u671B/\u5356\u51FA\u3002\u8F93\u51FA\u8BED\u8A00\uFF1A\u4E2D\u6587\u3002` },
        { role: "user", content: userPrompt }
      ],
      thinking: { type: "disabled" }
    });
    analysisText = completion.choices[0]?.message?.content ?? analysisText;
  } catch (err) {
    analysisText = `## \u26A0\uFE0F \u5206\u6790\u5931\u8D25

LLM \u8C03\u7528\u51FA\u9519\uFF1A${err.message}`;
  }
  if (includeDividend && data.market === "US" && outputFormat === "markdown") {
    try {
      const dividend = await analyzeDividend(data.code);
      const dividendMd = formatDividendMarkdown(dividend);
      analysisText += `

${dividendMd}`;
    } catch {
    }
  }
  return {
    code: data.code,
    market: data.market,
    name,
    verdict: extractVerdict(analysisText),
    analysis: analysisText,
    warnings,
    outputFormat,
    generatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
export async function analyzeMultipleStocks(stockDataList, outputFormat = "markdown", positions, includeDividend = false) {
  const results = [];
  for (const data of stockDataList) {
    const position = positions?.[data.code];
    results.push(await analyzeStock(data, outputFormat, position, includeDividend));
  }
  return results;
}
export async function analyzeChartImage(imageUrlOrBase64, stockCode, isBase64 = false) {
  try {
    const zai = await ZAI.create();
    const imageContent = isBase64 ? { type: "base64", data: imageUrlOrBase64, mediaType: "image/png" } : { type: "url", url: imageUrlOrBase64 };
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "system", content: "\u4F60\u662F\u6280\u672F\u5206\u6790\u4E13\u5BB6\uFF0C\u64C5\u957FK\u7EBF\u5F62\u6001\u8BC6\u522B\u3002\u8BF7\u7528\u4E2D\u6587\u56DE\u7B54\u3002" },
        {
          role: "user",
          content: [
            { type: "image", image: imageContent },
            { type: "text", text: `\u8FD9\u662F ${stockCode} \u7684K\u7EBF\u56FE\uFF0C\u8BF7\u5206\u6790\uFF1A
1. \u5F53\u524DK\u7EBF\u5F62\u6001
2. \u8D8B\u52BF\u65B9\u5411
3. \u5173\u952E\u652F\u6491\u4F4D\u548C\u538B\u529B\u4F4D
4. \u6210\u4EA4\u91CF\u914D\u5408
5. \u77ED\u671F\u64CD\u4F5C\u5EFA\u8BAE` }
          ]
        }
      ]
    });
    return completion.choices[0]?.message?.content ?? "\u26A0\uFE0F VLM \u672A\u8FD4\u56DE\u5185\u5BB9";
  } catch (err) {
    return `K\u7EBF\u56FE\u5206\u6790\u5931\u8D25\uFF1A${err.message}`;
  }
}
