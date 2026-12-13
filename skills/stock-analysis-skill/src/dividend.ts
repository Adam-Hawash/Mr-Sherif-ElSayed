import ZAI from "z-ai-web-dev-sdk";
function calcPayoutStatus(payoutRatio) {
  if (payoutRatio === null) return "unknown";
  if (payoutRatio < 40) return "safe";
  if (payoutRatio < 60) return "moderate";
  if (payoutRatio < 80) return "high";
  return "unsustainable";
}
function calcSafetyScore(data) {
  let score = 50;
  const factors = [];
  if (data.payoutRatio !== null) {
    if (data.payoutRatio < 40) {
      score += 20;
      factors.push(`\u6D3E\u606F\u7387\u5065\u5EB7\uFF08${data.payoutRatio.toFixed(0)}%\uFF09`);
    } else if (data.payoutRatio < 60) {
      score += 10;
      factors.push(`\u6D3E\u606F\u7387\u9002\u4E2D\uFF08${data.payoutRatio.toFixed(0)}%\uFF09`);
    } else if (data.payoutRatio < 80) {
      score -= 10;
      factors.push(`\u6D3E\u606F\u7387\u504F\u9AD8\uFF08${data.payoutRatio.toFixed(0)}%\uFF09`);
    } else {
      score -= 20;
      factors.push(`\u6D3E\u606F\u7387\u4E0D\u53EF\u6301\u7EED\uFF08${data.payoutRatio.toFixed(0)}%\uFF09`);
    }
  }
  if (data.dividendGrowth5y !== null) {
    if (data.dividendGrowth5y > 10) {
      score += 15;
      factors.push(`\u80A1\u606F\u589E\u957F\u5F3A\u52B2\uFF08${data.dividendGrowth5y.toFixed(1)}% CAGR\uFF09`);
    } else if (data.dividendGrowth5y > 5) {
      score += 10;
      factors.push(`\u80A1\u606F\u589E\u957F\u826F\u597D\uFF08${data.dividendGrowth5y.toFixed(1)}% CAGR\uFF09`);
    } else if (data.dividendGrowth5y > 0) {
      score += 5;
      factors.push(`\u80A1\u606F\u5C0F\u5E45\u589E\u957F\uFF08${data.dividendGrowth5y.toFixed(1)}% CAGR\uFF09`);
    } else {
      score -= 15;
      factors.push(`\u80A1\u606F\u4E0B\u964D\uFF08${data.dividendGrowth5y.toFixed(1)}% CAGR\uFF09`);
    }
  }
  if (data.consecutiveYears !== null) {
    if (data.consecutiveYears >= 25) {
      score += 15;
      factors.push(`\u80A1\u606F\u8D35\u65CF\uFF08\u8FDE\u7EED${data.consecutiveYears}\u5E74\u589E\u957F\uFF09`);
    } else if (data.consecutiveYears >= 10) {
      score += 10;
      factors.push(`\u957F\u671F\u7A33\u5B9A\u80A1\u606F\uFF08${data.consecutiveYears}\u5E74\uFF09`);
    } else if (data.consecutiveYears >= 5) {
      score += 5;
      factors.push(`\u80A1\u606F\u7A33\u5B9A\uFF08${data.consecutiveYears}\u5E74\uFF09`);
    }
  }
  if (data.dividendYield !== null) {
    if (data.dividendYield > 8) {
      score -= 10;
      factors.push(`\u6536\u76CA\u7387\u8FC7\u9AD8\uFF08${data.dividendYield.toFixed(1)}%\uFF09\uFF0C\u9700\u6838\u5B9E\u53EF\u6301\u7EED\u6027`);
    } else if (data.dividendYield < 1) {
      factors.push(`\u6536\u76CA\u7387\u504F\u4F4E\uFF08${data.dividendYield.toFixed(2)}%\uFF09`);
    }
  }
  return { score: Math.max(0, Math.min(100, score)), factors };
}
function calcIncomeRating(safetyScore) {
  if (safetyScore >= 80) return "excellent";
  if (safetyScore >= 60) return "good";
  if (safetyScore >= 40) return "moderate";
  return "poor";
}
async function fetchDividendData(ticker) {
  const zai = await ZAI.create();
  const completion = await zai.chat.completions.create({
    messages: [{
      role: "user",
      content: `\u8BF7\u67E5\u8BE2 ${ticker} \u7684\u80A1\u606F\u6570\u636E\uFF0C\u53EA\u8FD4\u56DE JSON\uFF0C\u5305\u542B\uFF1A
name\uFF08\u516C\u53F8\u540D\u79F0\uFF09, currentPrice\uFF08\u5F53\u524D\u80A1\u4EF7\uFF09,
dividendYield\uFF08\u5E74\u5316\u80A1\u606F\u7387%\uFF09, annualDividend\uFF08\u5E74\u5EA6\u6BCF\u80A1\u80A1\u606F\uFF09,
trailingEps\uFF08\u8FC7\u53BB12\u6708\u6BCF\u80A1\u6536\u76CA\uFF09,
exDividendDate\uFF08\u9664\u6743\u65E5 YYYY-MM-DD \u683C\u5F0F\uFF09,
paymentFrequency\uFF08"monthly"/"quarterly"/"annual"\uFF0C\u6839\u636E\u6D3E\u606F\u9891\u7387\u5224\u65AD\uFF09,
dividendHistory\uFF08\u8FD15\u5E74\u5E74\u5EA6\u80A1\u606F\u6570\u7EC4\uFF0C\u6BCF\u9879\u542B year \u548C total\uFF0C\u4ECE\u65B0\u5230\u65E7\u6392\u5E8F\uFF09,
consecutiveYears\uFF08\u8FDE\u7EED\u80A1\u606F\u589E\u957F\u5E74\u6570\uFF0C\u6574\u6570\uFF09,
dividendGrowth5y\uFF08\u8FD15\u5E74\u80A1\u606F CAGR %\uFF09\u3002
\u7F3A\u5931\u5B57\u6BB5\u586B null\uFF0C\u4E0D\u5F97\u634F\u9020\u3002`
    }],
    thinking: { type: "disabled" }
  });
  const raw = completion.choices[0]?.message?.content ?? "{}";
  return JSON.parse(raw.replace(/```json|```/g, "").trim());
}
export async function analyzeDividend(ticker) {
  ticker = ticker.toUpperCase();
  let raw = {};
  try {
    raw = await fetchDividendData(ticker);
  } catch (err) {
    return {
      ticker,
      name: ticker,
      currentPrice: null,
      dividendYield: null,
      annualDividend: null,
      payoutRatio: null,
      payoutStatus: "unknown",
      dividendGrowth5y: null,
      consecutiveYears: null,
      exDividendDate: null,
      paymentFrequency: null,
      safetyScore: 0,
      safetyFactors: [`\u6570\u636E\u83B7\u53D6\u5931\u8D25\uFF1A${err.message}`],
      incomeRating: "poor",
      dividendHistory: [],
      summary: `${ticker} \u80A1\u606F\u6570\u636E\u83B7\u53D6\u5931\u8D25\u3002`
    };
  }
  if (!raw.annualDividend || raw.annualDividend === 0) {
    return {
      ticker,
      name: raw.name ?? ticker,
      currentPrice: raw.currentPrice ?? null,
      dividendYield: null,
      annualDividend: null,
      payoutRatio: null,
      payoutStatus: "no_dividend",
      dividendGrowth5y: null,
      consecutiveYears: null,
      exDividendDate: null,
      paymentFrequency: null,
      safetyScore: 0,
      safetyFactors: ["\u8BE5\u80A1\u7968\u4E0D\u6D3E\u606F"],
      incomeRating: "no_dividend",
      dividendHistory: [],
      summary: `${ticker} \u76EE\u524D\u4E0D\u6D3E\u53D1\u80A1\u606F\u3002`
    };
  }
  const payoutRatio = raw.trailingEps && raw.trailingEps > 0 && raw.annualDividend ? parseFloat((raw.annualDividend / raw.trailingEps * 100).toFixed(1)) : null;
  const payoutStatus = calcPayoutStatus(payoutRatio);
  const { score: safetyScore, factors: safetyFactors } = calcSafetyScore({
    payoutRatio,
    dividendGrowth5y: raw.dividendGrowth5y ?? null,
    consecutiveYears: raw.consecutiveYears ?? null,
    dividendYield: raw.dividendYield ?? null
  });
  const incomeRating = calcIncomeRating(safetyScore);
  const parts = [];
  if (raw.dividendYield) parts.push(`\u6536\u76CA\u7387 ${Number(raw.dividendYield).toFixed(2)}%`);
  if (payoutRatio) parts.push(`\u6D3E\u606F\u7387 ${payoutRatio.toFixed(0)}%`);
  if (raw.dividendGrowth5y) parts.push(`5\u5E74\u589E\u957F ${Number(raw.dividendGrowth5y) > 0 ? "+" : ""}${Number(raw.dividendGrowth5y).toFixed(1)}%`);
  if (raw.consecutiveYears && raw.consecutiveYears >= 5) parts.push(`\u8FDE\u7EED\u589E\u957F ${raw.consecutiveYears} \u5E74`);
  const ratingLabel = {
    excellent: "\u4F18\u79C0",
    good: "\u826F\u597D",
    moderate: "\u4E00\u822C",
    poor: "\u8F83\u5DEE",
    no_dividend: "\u65E0\u80A1\u606F"
  };
  return {
    ticker,
    name: raw.name ?? ticker,
    currentPrice: raw.currentPrice ?? null,
    dividendYield: raw.dividendYield ? Number(Number(raw.dividendYield).toFixed(2)) : null,
    annualDividend: raw.annualDividend ?? null,
    payoutRatio,
    payoutStatus,
    dividendGrowth5y: raw.dividendGrowth5y ? Number(Number(raw.dividendGrowth5y).toFixed(2)) : null,
    consecutiveYears: raw.consecutiveYears ?? null,
    exDividendDate: raw.exDividendDate ?? null,
    paymentFrequency: raw.paymentFrequency ?? null,
    safetyScore,
    safetyFactors,
    incomeRating,
    dividendHistory: raw.dividendHistory ?? [],
    summary: `${ticker}\uFF08${raw.name ?? ""}\uFF09\uFF1A${parts.join("\uFF0C")}\u3002\u8BC4\u7EA7\uFF1A${ratingLabel[incomeRating]}`
  };
}
export function formatDividendMarkdown(analysis) {
  if (analysis.incomeRating === "no_dividend") {
    return `### \u{1F4B0} \u80A1\u606F\u5206\u6790 \xB7 ${analysis.ticker}

\u8BE5\u80A1\u7968\u76EE\u524D\u4E0D\u6D3E\u53D1\u80A1\u606F\u3002`;
  }
  const ratingEmoji = {
    excellent: "\u{1F3C6}",
    good: "\u2705",
    moderate: "\u26A0\uFE0F",
    poor: "\u274C",
    no_dividend: "\u2014"
  };
  const payoutLabel = {
    safe: "\u2705 \u5B89\u5168",
    moderate: "\u26A0\uFE0F \u9002\u4E2D",
    high: "\u26A0\uFE0F \u504F\u9AD8",
    unsustainable: "\u274C \u4E0D\u53EF\u6301\u7EED",
    unknown: "\u6682\u7F3A"
  };
  let md = `### \u{1F4B0} \u80A1\u606F\u5206\u6790 \xB7 ${analysis.ticker}\uFF08${analysis.name}\uFF09

| \u6307\u6807 | \u6570\u503C |
|------|------|
| \u80A1\u606F\u6536\u76CA\u7387 | ${analysis.dividendYield ? `${analysis.dividendYield}%` : "\u6682\u7F3A"} |
| \u5E74\u5EA6\u6BCF\u80A1\u80A1\u606F | ${analysis.annualDividend ? `$${analysis.annualDividend}` : "\u6682\u7F3A"} |
| \u6D3E\u606F\u9891\u7387 | ${analysis.paymentFrequency ?? "\u6682\u7F3A"} |
| \u9664\u6743\u65E5 | ${analysis.exDividendDate ?? "\u6682\u7F3A"} |
| \u6D3E\u606F\u7387 | ${analysis.payoutRatio ? `${analysis.payoutRatio}%\uFF08${payoutLabel[analysis.payoutStatus]}\uFF09` : "\u6682\u7F3A"} |
| 5\u5E74\u80A1\u606F\u589E\u957F | ${analysis.dividendGrowth5y ? `${analysis.dividendGrowth5y > 0 ? "+" : ""}${analysis.dividendGrowth5y}%` : "\u6682\u7F3A"} |
| \u8FDE\u7EED\u589E\u957F\u5E74\u6570 | ${analysis.consecutiveYears ?? "\u6682\u7F3A"} |

**\u5B89\u5168\u8BC4\u5206\uFF1A${analysis.safetyScore}/100\u3000${ratingEmoji[analysis.incomeRating]} \u6536\u5165\u8BC4\u7EA7\uFF1A${analysis.incomeRating.toUpperCase()}**

\u8BC4\u5206\u4F9D\u636E\uFF1A
${analysis.safetyFactors.map((f) => `- ${f}`).join("\n")}
`;
  if (analysis.dividendHistory.length > 0) {
    md += `
\u8FD1\u5E74\u80A1\u606F\u5386\u53F2\uFF1A
`;
    md += analysis.dividendHistory.slice(0, 5).map((h) => `- ${h.year}\u5E74\uFF1A$${h.total}`).join("\n");
  }
  return md;
}
export async function analyzeDividends(tickers) {
  const results = [];
  for (const ticker of tickers) {
    results.push(await analyzeDividend(ticker));
    await new Promise((r) => setTimeout(r, 200));
  }
  return results;
}
