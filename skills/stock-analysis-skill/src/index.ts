import ZAI from "z-ai-web-dev-sdk";
import { fetchMultipleStocks, fetchMarketOverview, fetchGlobalMacro } from "./dataFetcher";
import { analyzeMultipleStocks, analyzeChartImage } from "./analyzer";
import { analyzeDividends, formatDividendMarkdown } from "./dividend";
import { scanRumors, formatRumorMarkdown } from "./rumorScanner";
import {
  addToWatchlist,
  removeFromWatchlist,
  listWatchlist,
  checkAlerts,
  formatWatchlistMarkdown,
  formatAlertsMarkdown
} from "./watchlist";
function parseInput(raw) {
  const stocks = [];
  const positions = {};
  let outputFormat = "markdown";
  let mode = "full";
  let includeMarketReview = false;
  let includeGlobalMacro = true;
  let includeDividend = false;
  if (typeof raw === "string") {
    raw.split(/[,，\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean).forEach((c) => stocks.push(c));
  } else if (typeof raw === "object" && raw !== null) {
    const input = raw;
    const rawStocks = input.stocks ?? (input.stock ? [input.stock] : []);
    for (const s of rawStocks) {
      if (typeof s === "string") stocks.push(s.trim().toUpperCase());
      else if (s.code) {
        const code = s.code.trim().toUpperCase();
        stocks.push(code);
        if (s.position) positions[code] = s.position;
      }
    }
    outputFormat = input.outputFormat ?? input.format ?? "markdown";
    mode = input.mode ?? "full";
    includeMarketReview = input.includeMarketReview ?? false;
    includeGlobalMacro = input.includeGlobalMacro ?? true;
    includeDividend = input.includeDividend ?? false;
  }
  return { stocks, positions, outputFormat, mode, includeMarketReview, includeGlobalMacro, includeDividend };
}
function log(msg) {
  console.log(`[${(/* @__PURE__ */ new Date()).toISOString()}] ${msg}`);
}
function buildFullReport(results, globalMacro, marketOverview) {
  const date = (/* @__PURE__ */ new Date()).toLocaleDateString("zh-CN");
  const buy = results.filter((r) => ["\u4E70\u5165", "\u5F3A\u70C8\u4E70\u5165"].includes(r.verdict)).length;
  const watch = results.filter((r) => r.verdict === "\u89C2\u671B").length;
  const sell = results.filter((r) => r.verdict === "\u5356\u51FA").length;
  let output = `# \u{1F4C8} \u80A1\u7968\u667A\u80FD\u5206\u6790\u62A5\u544A
**\u751F\u6210\u65F6\u95F4\uFF1A** ${date}\u3000\uFF5C\u3000**\u5206\u6790 ${results.length} \u53EA**\u3000\uFF5C\u3000\u{1F7E2}\u4E70\u5165/\u5F3A\u70C8\u4E70\u5165 ${buy}\u3000\u{1F7E1}\u89C2\u671B ${watch}\u3000\u{1F534}\u5356\u51FA ${sell}

`;
  if (globalMacro) output += `---

## \u{1F30D} \u5168\u7403\u5B8F\u89C2\u901F\u89C8

${globalMacro}

`;
  if (marketOverview) output += `---

## \u{1F3AF} \u5927\u76D8\u590D\u76D8

${marketOverview}

`;
  output += `---

## \u{1F4CA} \u4E2A\u80A1\u51B3\u7B56\u4EEA\u8868\u76D8

`;
  output += results.map((r) => {
    const warn = r.warnings.length > 0 ? `
> \u26A0\uFE0F **\u9884\u8B66\uFF1A** ${r.warnings.join(" | ")}
` : "";
    return `${warn}
${r.analysis}

---
`;
  }).join("\n");
  return output;
}
async function exportToFormat(content, format) {
  const zai = await ZAI.create();
  const isPDF = format === "pdf";
  const completion = await zai.chat.completions.create({
    messages: [{
      role: "user",
      content: isPDF ? `\u8BF7\u521B\u5EFA\u4E00\u4EFD PDF \u6587\u6863\uFF0C\u5185\u5BB9\u662F\u4EE5\u4E0B\u80A1\u7968\u7814\u62A5\u3002\u8981\u6C42\uFF1AA4\u9875\u9762\uFF0C\u4E2D\u6587\u5B57\u4F53\uFF0C\u6BCF\u53EA\u80A1\u7968\u72EC\u7ACB\u5206\u9875\uFF0C\u7ED3\u8BBA\u7528\u989C\u8272\u6807\u6CE8\uFF0C\u672B\u5C3E\u9644\u514D\u8D23\u58F0\u660E\u3002

${content}` : `\u8BF7\u521B\u5EFA\u4E00\u4EFD Word (.docx) \u6587\u6863\uFF0C\u5185\u5BB9\u662F\u4EE5\u4E0B\u80A1\u7968\u7814\u62A5\u3002\u8981\u6C42\uFF1A\u4FDD\u7559\u6807\u9898\u5C42\u7EA7\uFF0C\u6BCF\u53EA\u80A1\u7968\u72EC\u7ACB\u5206\u9875\uFF0C\u4F5C\u6218\u8BA1\u5212\u7528\u8868\u683C\uFF0C\u672B\u5C3E\u9644\u514D\u8D23\u58F0\u660E\u3002

${content}`
    }],
    thinking: { type: "disabled" }
  });
  return completion.choices[0]?.message?.content ?? `${isPDF ? "PDF" : "Word"} \u751F\u6210\u5B8C\u6210`;
}
export async function run(rawInput) {
  let parsed;
  try {
    parsed = parseInput(rawInput);
  } catch (err) {
    return {
      success: false,
      format: "markdown",
      content: `\u274C \u8F93\u5165\u89E3\u6790\u5931\u8D25\uFF1A${err.message}`,
      summary: { total: 0, buy: 0, watch: 0, sell: 0, errors: 0 },
      error: err.message
    };
  }
  const { stocks, positions, outputFormat, mode, includeMarketReview, includeGlobalMacro, includeDividend } = parsed;
  if (!stocks.length) return {
    success: false,
    format: outputFormat,
    content: "\u274C \u672A\u63D0\u4F9B\u80A1\u7968\u4EE3\u7801",
    summary: { total: 0, buy: 0, watch: 0, sell: 0, errors: 0 }
  };
  log(`\u5206\u6790 ${stocks.length} \u53EA\uFF1A${stocks.join(", ")} | \u683C\u5F0F\uFF1A${outputFormat}`);
  let globalMacro;
  let marketOverview;
  await Promise.all([
    includeGlobalMacro ? fetchGlobalMacro().then((r) => {
      globalMacro = r;
    }) : Promise.resolve(),
    includeMarketReview ? fetchMarketOverview().then((r) => {
      marketOverview = r;
    }) : Promise.resolve()
  ]);
  let stockDataList;
  try {
    stockDataList = await fetchMultipleStocks(stocks, mode);
    log(`\u6570\u636E\u5B8C\u6210\uFF1A${stockDataList.filter((d) => !d.error).length}/${stocks.length}`);
  } catch (err) {
    return {
      success: false,
      format: outputFormat,
      content: `\u274C \u6570\u636E\u6293\u53D6\u5931\u8D25\uFF1A${err.message}`,
      summary: { total: stocks.length, buy: 0, watch: 0, sell: 0, errors: stocks.length },
      error: err.message
    };
  }
  const analysisResults = await analyzeMultipleStocks(stockDataList, outputFormat, positions, includeDividend);
  const signals = {};
  for (const r of analysisResults) signals[r.code] = r.verdict;
  await checkAlerts(signals).catch(() => {
  });
  let content;
  try {
    const markdown = buildFullReport(analysisResults, globalMacro, marketOverview);
    if (outputFormat === "pdf") content = await exportToFormat(markdown, "pdf");
    else if (outputFormat === "word") content = await exportToFormat(markdown, "word");
    else content = markdown;
  } catch (err) {
    return {
      success: false,
      format: outputFormat,
      content: `\u274C \u62A5\u544A\u751F\u6210\u5931\u8D25\uFF1A${err.message}`,
      summary: { total: stocks.length, buy: 0, watch: 0, sell: 0, errors: stocks.length },
      error: err.message
    };
  }
  const summary = {
    total: analysisResults.length,
    buy: analysisResults.filter((r) => ["\u4E70\u5165", "\u5F3A\u70C8\u4E70\u5165"].includes(r.verdict)).length,
    watch: analysisResults.filter((r) => r.verdict === "\u89C2\u671B").length,
    sell: analysisResults.filter((r) => r.verdict === "\u5356\u51FA").length,
    errors: stockDataList.filter((d) => d.error).length
  };
  log(`\u5B8C\u6210 \u2705 \u4E70\u5165:${summary.buy} \u89C2\u671B:${summary.watch} \u5356\u51FA:${summary.sell}`);
  return { success: true, format: outputFormat, content, summary };
}
export async function runDividend(tickers) {
  const codes = Array.isArray(tickers) ? tickers : tickers.split(/[,，\s]+/).filter(Boolean);
  log(`\u80A1\u606F\u5206\u6790\uFF1A${codes.join(", ")}`);
  const results = await analyzeDividends(codes.map((c) => c.toUpperCase()));
  let output = `# \u{1F4B0} \u80A1\u606F\u5206\u6790\u62A5\u544A
**\u751F\u6210\u65F6\u95F4\uFF1A** ${(/* @__PURE__ */ new Date()).toLocaleDateString("zh-CN")}

---

`;
  for (const r of results) output += formatDividendMarkdown(r) + "\n\n---\n\n";
  output += "_\u4EE5\u4E0A\u6570\u636E\u4EC5\u4F9B\u53C2\u8003\uFF0C\u4E0D\u6784\u6210\u6295\u8D44\u5EFA\u8BAE\u3002_";
  return output;
}
export async function runRumorScan() {
  log("\u5F00\u59CB\u4F20\u95FB\u626B\u63CF...");
  const result = await scanRumors();
  return formatRumorMarkdown(result);
}
export async function runWatchlistAdd(ticker, opts = {}) {
  const result = await addToWatchlist(ticker, opts);
  return result.message;
}
export async function runWatchlistRemove(ticker) {
  const result = await removeFromWatchlist(ticker);
  return result.message;
}
export async function runWatchlistList() {
  const data = await listWatchlist();
  return formatWatchlistMarkdown(data);
}
export async function runWatchlistCheck() {
  const result = await checkAlerts();
  return formatAlertsMarkdown(result);
}
export async function runChartAnalysis(stockCode, imageUrlOrBase64, isBase64 = false) {
  try {
    const result = await analyzeChartImage(imageUrlOrBase64, stockCode, isBase64);
    return { success: true, content: result };
  } catch (err) {
    return { success: false, content: `K\u7EBF\u56FE\u5206\u6790\u5931\u8D25\uFF1A${err.message}` };
  }
}
async function cli() {
  const args = process.argv.slice(2);
  const cmd = args[0];
  if (!cmd || cmd === "--help") {
    console.log(`
Stock Analysis Skill CLI

\u547D\u4EE4\uFF1A
  analyze <\u4EE3\u7801,...> [markdown|pdf|word] [--market-review] [--dividend]
  dividend <\u4EE3\u7801,...>
  rumors
  watch add <\u4EE3\u7801> [--target \u4EF7\u683C] [--stop \u4EF7\u683C] [--signal]
  watch remove <\u4EE3\u7801>
  watch list
  watch check

\u793A\u4F8B\uFF1A
  ts-node src/index.ts analyze 600519,00700.HK,AAPL
  ts-node src/index.ts analyze AAPL --dividend
  ts-node src/index.ts dividend JNJ PG KO
  ts-node src/index.ts rumors
  ts-node src/index.ts watch add AAPL --target 200 --stop 150
  ts-node src/index.ts watch list
    `);
    process.exit(0);
  }
  if (cmd === "analyze") {
    const codes = (args[1] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const format = ["markdown", "pdf", "word"].find((f) => args.includes(f)) ?? "markdown";
    const includeMarketReview = args.includes("--market-review");
    const includeDividend = args.includes("--dividend");
    const result = await run({ stocks: codes, outputFormat: format, includeMarketReview, includeDividend });
    console.log(result.content);
    console.log("\n\u{1F4CA} \u6C47\u603B:", result.summary);
  } else if (cmd === "dividend") {
    const codes = args.slice(1).filter((a) => !a.startsWith("--"));
    console.log(await runDividend(codes));
  } else if (cmd === "rumors") {
    console.log(await runRumorScan());
  } else if (cmd === "watch") {
    const sub = args[1];
    if (sub === "add") {
      const ticker = args[2];
      const targetIdx = args.indexOf("--target");
      const stopIdx = args.indexOf("--stop");
      console.log(await runWatchlistAdd(ticker, {
        targetPrice: targetIdx >= 0 ? Number(args[targetIdx + 1]) : void 0,
        stopPrice: stopIdx >= 0 ? Number(args[stopIdx + 1]) : void 0,
        alertOnSignal: args.includes("--signal")
      }));
    } else if (sub === "remove") {
      console.log(await runWatchlistRemove(args[2]));
    } else if (sub === "list") {
      console.log(await runWatchlistList());
    } else if (sub === "check") {
      console.log(await runWatchlistCheck());
    }
  }
}
if (require.main === module) {
  cli().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
