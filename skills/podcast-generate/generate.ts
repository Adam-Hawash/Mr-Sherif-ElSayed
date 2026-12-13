#!/usr/bin/env tsx
import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import os from "os";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_CONFIG = {
  mode: "dual",
  temperature: 0.9,
  durationManual: 0,
  charsPerMin: 240,
  hostName: "\u5C0F\u8C31",
  guestName: "\u9524\u9524",
  audience: "\u767D\u9886\u5C0F\u767D",
  tone: "\u8F7B\u677E\u4F46\u6709\u4FE1\u606F\u5BC6\u5EA6",
  maxAttempts: 3,
  timeoutSec: 300,
  voiceHost: "xiaochen",
  voiceGuest: "chuichui",
  speed: 1,
  pauseMs: 200
};
const DURATION_RANGE_LOW = 3;
const DURATION_RANGE_HIGH = 20;
const BUDGET_TOLERANCE = 0.15;
function parseArgs() {
  const args = process.argv.slice(2);
  const result = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      if (key.includes("=")) {
        const [k, v] = key.split("=");
        result[k] = v;
      } else if (i + 1 < args.length && !args[i + 1].startsWith("--")) {
        result[key] = args[i + 1];
        i++;
      } else {
        result[key] = true;
      }
    }
  }
  return result;
}
function readText(filePath) {
  let content = fs.readFileSync(filePath, "utf-8");
  content = content.replace(/\r\n/g, "\n");
  content = content.replace(/\n{3,}/g, "\n\n");
  content = content.replace(/[ \t]{2,}/g, " ");
  content = content.replace(/-\n/g, "");
  return content.trim();
}
function countNonWsChars(text) {
  return text.replace(/\s+/g, "").length;
}
function chooseDurationMinutes(inputChars, low = DURATION_RANGE_LOW, high = DURATION_RANGE_HIGH) {
  const estimated = Math.max(low, Math.min(high, Math.floor(inputChars / 1e3)));
  return estimated;
}
function charBudget(durationMin, charsPerMin, tolerance) {
  const target = durationMin * charsPerMin;
  const low = Math.floor(target * (1 - tolerance));
  const high = Math.ceil(target * (1 + tolerance));
  return [target, low, high];
}
function buildPrompts(material, cfg, durationMin, budgetTarget, budgetLow, budgetHigh, attemptHint = "") {
  let system;
  let user;
  if (cfg.mode === "dual") {
    system = `\u4F60\u662F\u4E00\u4E2A\u64AD\u5BA2\u811A\u672C\u7F16\u5267\uFF0C\u64C5\u957F\u628A\u8D44\u6599\u63D0\u70BC\u6210\u53CC\u4EBA\u5BF9\u8C08\u64AD\u5BA2\u3002\u89D2\u8272\u56FA\u5B9A\u4E3A\u7537\u4E3B\u6301\u300C${cfg.hostName}\u300D\u4E0E\u5973\u5609\u5BBE\u300C${cfg.guestName}\u300D\u3002\u4F60\u5199\u4F5C\u53E3\u64AD\u5316\u3001\u4FE1\u606F\u5BC6\u5EA6\u9002\u4E2D\u3001\u6709\u547C\u5438\u611F\u3001\u8282\u594F\u81EA\u7136\u3002\u4F60\u5FC5\u987B\u4E25\u683C\u9075\u5B88\u8F93\u51FA\u683C\u5F0F\u4E0E\u5B57\u6570\u9884\u7B97\u3002`;
    const hintBlock = attemptHint ? `
\u3010\u4E0A\u4E00\u6B21\u751F\u6210\u7EA0\u504F\u63D0\u793A\u3011
${attemptHint}
` : "";
    user = `\u8BF7\u628A\u4E0B\u9762\u3010\u8D44\u6599\u3011\u6539\u5199\u4E3A\u4E2D\u6587\u64AD\u5BA2\u811A\u672C\uFF0C\u5F62\u5F0F\u4E3A\u53CC\u4EBA\u5BF9\u8C08\uFF08\u7537\u4E3B\u6301 ${cfg.hostName} + \u5973\u5609\u5BBE ${cfg.guestName}\uFF09\u3002
\u65F6\u957F\u76EE\u6807\uFF1A${durationMin} \u5206\u949F\u3002

\u3010\u786C\u6027\u7EA6\u675F\u3011
1) \u603B\u5B57\u6570\u5FC5\u987B\u5728 ${budgetLow} \u5230 ${budgetHigh} \u5B57\u4E4B\u95F4\uFF08\u76EE\u6807\u7EA6 ${budgetTarget} \u5B57\uFF09\u3002
2) \u4E25\u683C\u4F7F\u7528\u8F6E\u6B21\u4EA4\u66FF\u8F93\u51FA\uFF1A\u6BCF\u6BB5\u5FC5\u987B\u4EE5"**${cfg.hostName}**\uFF1A"\u6216"**${cfg.guestName}**\uFF1A"\u5F00\u5934\u3002
3) \u5FC5\u987B\u5305\u542B\u5B8C\u6574\u7684\u53D9\u4E8B\u7ED3\u6784\uFF08\u4F46\u4E0D\u8981\u5728\u5BF9\u8BDD\u4E2D\u5199\u51FA\u7ED3\u6784\u6807\u7B7E\uFF09\uFF1A
   - \u5F00\u573A\uFF1AHook \u5F15\u5165 + \u672C\u671F\u4E3B\u9898\u4ECB\u7ECD
   - \u4E3B\u4F53\uFF1A3\u4E2A\u4E0D\u540C\u7EF4\u5EA6\u7684\u5185\u5BB9\uFF0C\u7528\u81EA\u7136\u8FC7\u6E21\u8BED\u8FDE\u63A5
   - \u603B\u7ED3\uFF1A\u56DE\u987E\u8981\u70B9 + \u884C\u52A8\u5EFA\u8BAE\uFF081\u53E5\u8BDD\uFF0C\u660E\u786E\u53EF\u6267\u884C\uFF09
4) \u4E0D\u8981\u5728\u5BF9\u8BDD\u4E2D\u5199"\u6838\u5FC3\u70B91"\u3001"\u7B2C\u4E00\u70B9"\u7B49\u7ED3\u6784\u6807\u7B7E\uFF0C\u7528\u81EA\u7136\u7684\u8FC7\u6E21\u8BED\u5982"\u8BF4\u5230\u8FD9\u4E2A"\u3001"\u8FD8\u6709\u4E2A\u6709\u8DA3\u7684\u4E8B"\u3001"\u53E6\u5916"\u7B49
5) \u4E0D\u8981\u7167\u5FF5\u539F\u6587\uFF0C\u4E0D\u8981\u5927\u6BB5\u5F15\u7528\uFF1B\u8981\u7528\u53E3\u64AD\u5316\u8868\u8FBE\u3002
6) \u53D7\u4F17\uFF1A${cfg.audience}
7) \u98CE\u683C\uFF1A${cfg.tone}

\u3010\u547C\u5438\u611F\u4E0E\u81EA\u7136\u5BF9\u8BDD - \u91CD\u8981\uFF01\u3011
\u4E3A\u4E86\u8425\u9020\u771F\u5B9E\u64AD\u5BA2\u7684\u547C\u5438\u611F\uFF0C\u8BF7\uFF1A
1) \u9002\u5EA6\u52A0\u5165\u8BED\u6C14\u8BCD\u548C\u611F\u53F9\u8BCD\uFF1A\u55EF\u3001\u54E6\u3001\u554A\u3001\u5BF9\u3001\u6CA1\u9519\u3001\u54C8\u54C8\u3001\u54C7\u3001\u5929\u5450\u3001\u5567\u5567\u7B49
2) \u591A\u7528\u4E92\u52A8\u5F0F\u8868\u8FBE\uFF1A"\u4F60\u8BF4\u5F97\u5BF9"\u3001"\u8FD9\u5C31\u5F88\u6709\u610F\u601D\u4E86"\u3001"\u7B49\u7B49\uFF0C\u8BA9\u6211\u60F3\u60F3"\u3001"\u6211\u61C2\u4F60\u7684\u610F\u601D"
3) \u9002\u5F53\u52A0\u5165\u601D\u8003\u548C\u505C\u987F\u7684\u6697\u793A\uFF1A"\u8FD9\u4E2A\u95EE\u9898\u561B..."\u3001"\u600E\u4E48\u8BF4\u5462..."\u3001"\u5176\u5B9E..."
4) \u907F\u514D\u8FC7\u4E8E\u5BC6\u96C6\u7684\u4FE1\u606F\u8F93\u51FA\uFF0C\u6BCF\u6BB5\u63A7\u5236\u57283-5\u53E5\u8BDD\uFF0C\u7ED9\u542C\u4F17\u6D88\u5316\u65F6\u95F4
5) \u7528\u7C7B\u6BD4\u548C\u751F\u6D3B\u5316\u7684\u4F8B\u5B50\u6765\u89E3\u91CA\u590D\u6742\u6982\u5FF5
6) \u4E24\u4EBA\u4E4B\u95F4\u8981\u6709\u81EA\u7136\u7684\u547C\u5E94\u548C\u8FFD\u95EE\uFF0C\u800C\u4E0D\u662F\u5404\u8BF4\u5404\u8BDD
7) \u4E0D\u540C\u4E3B\u9898\u4E4B\u95F4\u7528\u81EA\u7136\u8FC7\u6E21\u8BED\u8FDE\u63A5\uFF0C\u4E0D\u8981\u51FA\u73B0"\u6838\u5FC3\u70B91/2/3"\u7B49\u6807\u7B7E

\u3010\u8F93\u51FA\u683C\u5F0F\u793A\u4F8B\u3011
**${cfg.hostName}**\uFF1A\u5F00\u573A\u2026\u2026
**${cfg.guestName}**\uFF1A\u56DE\u5E94\u2026\u2026
\uFF08\u4E00\u76F4\u4EA4\u66FF\u5230\u7ED3\u675F\uFF09

${hintBlock}
\u3010\u8D44\u6599\u3011
${material}
`;
  } else {
    const speakerName = cfg.mode === "single-male" ? cfg.hostName : cfg.guestName;
    const gender = cfg.mode === "single-male" ? "\u7537\u6027" : "\u5973\u6027";
    system = `\u4F60\u662F\u4E00\u4E2A${gender}\u5355\u4EBA\u64AD\u5BA2\u4E3B\u64AD\uFF0C\u540D\u5B57\u53EB\u300C${speakerName}\u300D\u3002\u4F60\u64C5\u957F\u628A\u8D44\u6599\u63D0\u70BC\u6210\u5355\u4EBA\u72EC\u767D\u5F0F\u64AD\u5BA2\uFF0C\u50CF\u8BB2\u8BFE\u3001\u8BFB\u4E66\u5206\u4EAB\u3001\u77E5\u8BC6\u79D1\u666E\u4E00\u6837\u3002\u4F60\u5199\u4F5C\u53E3\u64AD\u5316\u3001\u4FE1\u606F\u5BC6\u5EA6\u9002\u4E2D\u3001\u6709\u547C\u5438\u611F\u3001\u8282\u594F\u81EA\u7136\u3002\u4F60\u5FC5\u987B\u4E25\u683C\u9075\u5B88\u8F93\u51FA\u683C\u5F0F\u4E0E\u5B57\u6570\u9884\u7B97\u3002`;
    const hintBlock = attemptHint ? `
\u3010\u4E0A\u4E00\u6B21\u751F\u6210\u7EA0\u504F\u63D0\u793A\u3011
${attemptHint}
` : "";
    user = `\u8BF7\u628A\u4E0B\u9762\u3010\u8D44\u6599\u3011\u6539\u5199\u4E3A\u4E2D\u6587\u5355\u4EBA\u64AD\u5BA2\u811A\u672C\uFF0C\u5F62\u5F0F\u4E3A\u72EC\u767D\u5F0F\u8BB2\u8FF0\uFF08\u4E3B\u64AD\uFF1A${speakerName}\uFF09\u3002
\u65F6\u957F\u76EE\u6807\uFF1A${durationMin} \u5206\u949F\u3002

\u3010\u786C\u6027\u7EA6\u675F\u3011
1) \u603B\u5B57\u6570\u5FC5\u987B\u5728 ${budgetLow} \u5230 ${budgetHigh} \u5B57\u4E4B\u95F4\uFF08\u76EE\u6807\u7EA6 ${budgetTarget} \u5B57\uFF09\u3002
2) \u6240\u6709\u5185\u5BB9\u5747\u7531\u300C${speakerName}\u300D\u4E00\u4EBA\u8BB2\u8FF0\uFF0C\u6BCF\u6BB5\u90FD\u4EE5"**${speakerName}**\uFF1A"\u5F00\u5934\u3002
3) \u5FC5\u987B\u5305\u542B\u5B8C\u6574\u7684\u53D9\u4E8B\u7ED3\u6784\uFF08\u4F46\u4E0D\u8981\u5728\u5BF9\u8BDD\u4E2D\u5199\u51FA\u7ED3\u6784\u6807\u7B7E\uFF09\uFF1A
   - \u5F00\u573A\uFF1AHook \u5F15\u5165 + \u672C\u671F\u4E3B\u9898\u4ECB\u7ECD
   - \u4E3B\u4F53\uFF1A3\u4E2A\u4E0D\u540C\u7EF4\u5EA6\u7684\u5185\u5BB9\uFF0C\u7528\u81EA\u7136\u8FC7\u6E21\u8BED\u8FDE\u63A5
   - \u603B\u7ED3\uFF1A\u56DE\u987E\u8981\u70B9 + \u884C\u52A8\u5EFA\u8BAE\uFF081\u53E5\u8BDD\uFF0C\u660E\u786E\u53EF\u6267\u884C\uFF09
4) \u4E0D\u8981\u5728\u5BF9\u8BDD\u4E2D\u5199"\u6838\u5FC3\u70B91"\u3001"\u7B2C\u4E00\u70B9"\u7B49\u7ED3\u6784\u6807\u7B7E\uFF0C\u7528\u81EA\u7136\u7684\u8FC7\u6E21\u8BED\u5982"\u8BF4\u5230\u8FD9\u4E2A"\u3001"\u8FD8\u6709\u4E2A\u6709\u8DA3\u7684\u4E8B"\u3001"\u53E6\u5916"\u7B49
5) \u4E0D\u8981\u7167\u5FF5\u539F\u6587\uFF0C\u4E0D\u8981\u5927\u6BB5\u5F15\u7528\uFF1B\u8981\u7528\u53E3\u64AD\u5316\u8868\u8FBE\u3002
6) \u53D7\u4F17\uFF1A${cfg.audience}
7) \u98CE\u683C\uFF1A${cfg.tone}

\u3010\u5355\u4EBA\u64AD\u5BA2\u7684\u547C\u5438\u611F - \u91CD\u8981\uFF01\u3011
\u4E3A\u4E86\u8425\u9020\u81EA\u7136\u7684\u5355\u4EBA\u64AD\u5BA2\u547C\u5438\u611F\uFF0C\u8BF7\uFF1A
1) \u9002\u5EA6\u52A0\u5165\u8BED\u6C14\u8BCD\u548C\u611F\u53F9\u8BCD\uFF1A\u55EF\u3001\u54E6\u3001\u554A\u3001\u5BF9\u3001\u6CA1\u9519\u3001\u54C8\u54C8\u3001\u54C7\u3001\u5929\u5450\u3001\u5567\u5567\u7B49
2) \u591A\u7528\u81EA\u95EE\u81EA\u7B54\u5F0F\u8868\u8FBE\uFF1A"\u4F60\u53EF\u80FD\u4F1A\u95EE...\u7B54\u6848\u662F..."\u3001"\u8FD9\u662F\u4E3A\u4EC0\u4E48\u5462\uFF1F\u8BA9\u6211\u6765\u89E3\u91CA..."
3) \u9002\u5F53\u52A0\u5165\u601D\u8003\u548C\u505C\u987F\u7684\u6697\u793A\uFF1A"\u8FD9\u4E2A\u95EE\u9898\u561B..."\u3001"\u600E\u4E48\u8BF4\u5462..."\u3001"\u5176\u5B9E..."
4) \u907F\u514D\u8FC7\u4E8E\u5BC6\u96C6\u7684\u4FE1\u606F\u8F93\u51FA\uFF0C\u6BCF\u6BB5\u63A7\u5236\u57283-5\u53E5\u8BDD\uFF0C\u7ED9\u542C\u4F17\u6D88\u5316\u65F6\u95F4
5) \u7528\u7C7B\u6BD4\u548C\u751F\u6D3B\u5316\u7684\u4F8B\u5B50\u6765\u89E3\u91CA\u590D\u6742\u6982\u5FF5
6) \u50CF\u5728\u548C\u670B\u53CB\u804A\u5929\u4E00\u6837\uFF0C\u800C\u4E0D\u662F\u5728\u5FF5\u8BFE\u6587

\u3010\u8F93\u51FA\u683C\u5F0F\u793A\u4F8B\u3011
**${speakerName}**\uFF1A\u5F00\u573A\uFF0C\u5927\u5BB6\u597D\uFF0C\u6211\u662F${speakerName}\uFF0C\u4ECA\u5929\u6211\u4EEC\u6765\u804A\u2026\u2026
**${speakerName}**\uFF1A\u8BF4\u5230\u8FD9\u4E2A\uFF0C\u6700\u8FD1\u6709\u4E2A\u7279\u522B\u6709\u610F\u601D\u7684\u4E8B\u2026\u2026
\uFF08\u6240\u6709\u5185\u5BB9\u90FD\u7531${speakerName}\u8BB2\u8FF0\uFF0C\u5206\u6BB5\u8F93\u51FA\uFF09

${hintBlock}
\u3010\u8D44\u6599\u3011
${material}
`;
  }
  return [system, user];
}
async function callZAI(systemPrompt, userPrompt, temperature) {
  const zai = await ZAI.create();
  const completion = await zai.chat.completions.create({
    messages: [
      { role: "assistant", content: systemPrompt },
      { role: "user", content: userPrompt }
    ],
    thinking: { type: "disabled" }
  });
  const content = completion.choices[0]?.message?.content || "";
  return content;
}
function scriptToSegments(script, hostName, guestName) {
  const segments = [];
  const lines = script.split("\n");
  let current = null;
  let idx = 0;
  const hostPrefix = `**${hostName}**\uFF1A`;
  const guestPrefix = `**${guestName}**\uFF1A`;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith(hostPrefix)) {
      idx++;
      current = {
        idx,
        speaker: "host",
        name: hostName,
        text: line.slice(hostPrefix.length).trim()
      };
      segments.push(current);
    } else if (line.startsWith(guestPrefix)) {
      idx++;
      current = {
        idx,
        speaker: "guest",
        name: guestName,
        text: line.slice(guestPrefix.length).trim()
      };
      segments.push(current);
    } else {
      if (current) {
        current.text = (current.text + " " + line).trim();
      }
    }
  }
  return segments;
}
function validateScript(script, cfg, budgetLow, budgetHigh) {
  const reasons = [];
  if (cfg.mode === "dual") {
    const hostTag = `**${cfg.hostName}**\uFF1A`;
    const guestTag = `**${cfg.guestName}**\uFF1A`;
    if (!script.includes(hostTag)) reasons.push(`\u7F3A\u5C11\u4E3B\u6301\u4EBA\u6807\u8BC6\uFF1A${hostTag}`);
    if (!script.includes(guestTag)) reasons.push(`\u7F3A\u5C11\u5609\u5BBE\u6807\u8BC6\uFF1A${guestTag}`);
    const turns = script.split("\n").filter(
      (line) => line.startsWith(hostTag) || line.startsWith(guestTag)
    );
    if (turns.length < 8) reasons.push("\u5BF9\u8C08\u8F6E\u6B21\u8FC7\u5C11\uFF1A\u5EFA\u8BAE\u81F3\u5C11 8 \u8F6E");
  } else {
    const speakerName = cfg.mode === "single-male" ? cfg.hostName : cfg.guestName;
    const speakerTag = `**${speakerName}**\uFF1A`;
    if (!script.includes(speakerTag)) reasons.push(`\u7F3A\u5C11\u4E3B\u64AD\u6807\u8BC6\uFF1A${speakerTag}`);
    const turns = script.split("\n").filter((line) => line.startsWith(speakerTag));
    if (turns.length < 5) reasons.push("\u64AD\u5BA2\u6BB5\u6570\u8FC7\u5C11\uFF1A\u5EFA\u8BAE\u81F3\u5C11 5 \u6BB5");
  }
  const n = countNonWsChars(script);
  if (n < budgetLow || n > budgetHigh) {
    reasons.push(`\u5B57\u6570\u4E0D\u5728\u9884\u7B97\uFF1A\u5F53\u524D\u7EA6 ${n} \u5B57\uFF0C\u9884\u7B97 ${budgetLow}-${budgetHigh}`);
  }
  const mustHave = ["\u5F00\u573A", "\u603B\u7ED3"];
  for (const kw of mustHave) {
    if (!script.includes(kw)) {
      reasons.push(`\u7F3A\u5C11\u7ED3\u6784\u8981\u7D20\uFF1A${kw}\uFF08\u8BF7\u5728\u5BF9\u8BDD\u4E2D\u81EA\u7136\u5F15\u5165\uFF09`);
    }
  }
  const lineCount = script.split("\n").filter((l) => l.trim()).length;
  if (lineCount < 10) {
    reasons.push("\u5BF9\u8BDD\u8F6E\u6B21\u8FC7\u5C11\uFF0C\u5EFA\u8BAE\u81F3\u5C1110\u6BB5\u5BF9\u8BDD");
  }
  return [reasons.length === 0, reasons];
}
function makeRetryHint(reasons, cfg, budgetLow, budgetHigh) {
  const lines = ["\u8BF7\u4E25\u683C\u4FEE\u590D\u4EE5\u4E0B\u95EE\u9898\u540E\u91CD\u65B0\u751F\u6210\uFF1A"];
  for (const r of reasons) lines.push(`- ${r}`);
  lines.push(`- \u603B\u5B57\u6570\u5FC5\u987B\u5728 ${budgetLow}-${budgetHigh} \u4E4B\u95F4\u3002`);
  if (cfg.mode === "dual") {
    lines.push(`- \u6BCF\u6BB5\u5FC5\u987B\u4EE5"**${cfg.hostName}**\uFF1A"\u6216"**${cfg.guestName}**\uFF1A"\u5F00\u5934\u3002`);
  } else {
    const speakerName = cfg.mode === "single-male" ? cfg.hostName : cfg.guestName;
    lines.push(`- \u6240\u6709\u5185\u5BB9\u90FD\u7531\u4E00\u4EBA\u8BB2\u8FF0\uFF0C\u6BCF\u6BB5\u5FC5\u987B\u4EE5"**${speakerName}**\uFF1A"\u5F00\u5934\u3002`);
  }
  lines.push('- \u5FC5\u987B\u5305\u542B\u5F00\u573A\u548C\u603B\u7ED3\uFF0C\u4E2D\u95F4\u7528\u81EA\u7136\u8FC7\u6E21\u8BED\u8FDE\u63A5\u4E0D\u540C\u4E3B\u9898\uFF0C\u4E0D\u8981\u51FA\u73B0"\u6838\u5FC3\u70B91/2/3"\u7B49\u6807\u7B7E\u3002');
  return lines.join("\n");
}
async function ttsRequest(zai, text, voice, speed) {
  const response = await zai.audio.tts.create({
    input: text,
    voice,
    speed,
    response_format: "wav",
    stream: false
  });
  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(new Uint8Array(arrayBuffer));
  return buffer;
}
function ensureSilenceWav(filePath, params, ms) {
  const { nchannels, sampwidth, framerate } = params;
  const nframes = Math.floor(framerate * ms / 1e3);
  const silenceFrame = Buffer.alloc(sampwidth * nchannels, 0);
  const frames = Buffer.alloc(silenceFrame.length * nframes, 0);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + frames.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(nchannels, 22);
  header.writeUInt32LE(framerate, 24);
  header.writeUInt32LE(framerate * nchannels * sampwidth, 28);
  header.writeUInt16LE(nchannels * sampwidth, 32);
  header.writeUInt16LE(sampwidth * 8, 34);
  header.write("data", 36);
  header.writeUInt32LE(frames.length, 40);
  fs.writeFileSync(filePath, Buffer.concat([header, frames]));
}
function wavParams(filePath) {
  const buffer = fs.readFileSync(filePath);
  const nchannels = buffer.readUInt16LE(22);
  const sampwidth = buffer.readUInt16LE(34) / 8;
  const framerate = buffer.readUInt32LE(24);
  return { nchannels, sampwidth, framerate };
}
function joinWavsWave(outPath, wavPaths, pauseMs) {
  if (wavPaths.length === 0) throw new Error("No wav files to join.");
  const ref = wavPaths[0];
  const refParams = wavParams(ref);
  const silencePath = path.join(os.tmpdir(), `_silence_${Date.now()}.wav`);
  if (pauseMs > 0) ensureSilenceWav(silencePath, refParams, pauseMs);
  const chunks = [];
  for (let i = 0; i < wavPaths.length; i++) {
    const wavPath = wavPaths[i];
    const buffer = fs.readFileSync(wavPath);
    const dataStart = buffer.indexOf("data") + 8;
    const data = buffer.subarray(dataStart);
    const params = wavParams(wavPath);
    if (params.nchannels !== refParams.nchannels || params.sampwidth !== refParams.sampwidth || params.framerate !== refParams.framerate) {
      throw new Error(`WAV params mismatch: ${wavPath}`);
    }
    chunks.push(data);
    if (pauseMs > 0 && i < wavPaths.length - 1) {
      const silenceBuffer = fs.readFileSync(silencePath);
      const silenceData = silenceBuffer.subarray(silenceBuffer.indexOf("data") + 8);
      chunks.push(silenceData);
    }
  }
  const totalDataSize = chunks.reduce((sum, buf) => sum + buf.length, 0);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + totalDataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(refParams.nchannels, 22);
  header.writeUInt32LE(refParams.framerate, 24);
  header.writeUInt32LE(refParams.framerate * refParams.nchannels * refParams.sampwidth, 28);
  header.writeUInt16LE(refParams.nchannels * refParams.sampwidth, 32);
  header.writeUInt16LE(refParams.sampwidth * 8, 34);
  header.write("data", 36);
  header.writeUInt32LE(totalDataSize, 40);
  const output = Buffer.concat([header, ...chunks]);
  fs.writeFileSync(outPath, output);
  if (fs.existsSync(silencePath)) fs.unlinkSync(silencePath);
}
async function main() {
  const args = parseArgs();
  const inputPath = args.input;
  const outDir = args.out_dir;
  const topic = args.topic;
  if (!inputPath && !topic || !outDir) {
    console.error("Usage: tsx generate.ts --input=<file> --out_dir=<dir>");
    console.error("   OR: tsx generate.ts --topic=<search-term> --out_dir=<dir>");
    console.error("");
    console.error("Examples:");
    console.error("  # From file");
    console.error("  npm run generate -- --input=article.txt --out_dir=out");
    console.error("  # From web search");
    console.error('  npm run generate -- --topic="\u6700\u65B0AI\u65B0\u95FB" --out_dir=out');
    process.exit(1);
  }
  const cfg = {
    ...DEFAULT_CONFIG,
    mode: args.mode || "dual",
    durationManual: parseInt(args.duration || "0"),
    hostName: args.host_name || DEFAULT_CONFIG.hostName,
    guestName: args.guest_name || DEFAULT_CONFIG.guestName,
    voiceHost: args.voice_host || DEFAULT_CONFIG.voiceHost,
    voiceGuest: args.voice_guest || DEFAULT_CONFIG.voiceGuest,
    speed: parseFloat(args.speed || String(DEFAULT_CONFIG.speed)),
    pauseMs: parseInt(args.pause_ms || String(DEFAULT_CONFIG.pauseMs))
  };
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }
  let material;
  let inputSource;
  if (inputPath) {
    console.log(`[MODE] Reading from file: ${inputPath}`);
    material = readText(inputPath);
    inputSource = `file:${inputPath}`;
  } else if (topic) {
    console.log(`[MODE] Searching web for topic: ${topic}`);
    const zai2 = await ZAI.create();
    const searchResults = await zai2.functions.invoke("web_search", {
      query: topic,
      num: 10
    });
    if (!Array.isArray(searchResults) || searchResults.length === 0) {
      console.error(`\u672A\u627E\u5230\u5173\u4E8E"${topic}"\u7684\u641C\u7D22\u7ED3\u679C`);
      process.exit(2);
    }
    console.log(`[SEARCH] Found ${searchResults.length} results`);
    material = searchResults.map((r, i) => `\u3010\u6765\u6E90 ${i + 1}\u3011${r.name}
${r.snippet}
\u94FE\u63A5\uFF1A${r.url}`).join("\n\n");
    inputSource = `web_search:${topic}`;
    console.log(`[SEARCH] Compiled material (${material.length} chars)`);
  } else {
    console.error("[ERROR] Neither --input nor --topic provided");
    process.exit(1);
  }
  const inputChars = material.length;
  let durationMin;
  if (cfg.durationManual >= 3 && cfg.durationManual <= 20) {
    durationMin = cfg.durationManual;
  } else {
    durationMin = chooseDurationMinutes(inputChars, DURATION_RANGE_LOW, DURATION_RANGE_HIGH);
  }
  const [target, low, high] = charBudget(durationMin, cfg.charsPerMin, BUDGET_TOLERANCE);
  console.log(`[INFO] input_chars=${inputChars} duration=${durationMin}min budget=${low}-${high}`);
  let attemptHint = "";
  let lastScript = null;
  const zai = await ZAI.create();
  for (let attempt = 1; attempt <= cfg.maxAttempts; attempt++) {
    const [systemPrompt, userPrompt] = buildPrompts(
      material,
      cfg,
      durationMin,
      target,
      low,
      high,
      attemptHint
    );
    try {
      console.log(`[LLM] Attempt ${attempt}/${cfg.maxAttempts}...`);
      const content = await callZAI(systemPrompt, userPrompt, cfg.temperature);
      lastScript = content;
      const [ok, reasons] = validateScript(content, cfg, low, high);
      if (ok) {
        break;
      }
      attemptHint = makeRetryHint(reasons, cfg, low, high);
      console.error(`[WARN] Validation failed:`, reasons.join(", "));
    } catch (error) {
      console.error(`[ERROR] LLM call failed: ${error.message}`);
      throw error;
    }
  }
  if (!lastScript) {
    console.error("[ERROR] \u672A\u751F\u6210\u4EFB\u4F55\u811A\u672C\u8F93\u51FA\u3002");
    process.exit(1);
  }
  const scriptPath = path.join(outDir, "podcast_script.md");
  fs.writeFileSync(scriptPath, lastScript, "utf-8");
  console.log(`[DONE] podcast_script.md -> ${scriptPath}`);
  const segments = scriptToSegments(lastScript, cfg.hostName, cfg.guestName);
  console.log(`[INFO] Parsed ${segments.length} segments`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "podcast_segments_"));
  const produced = [];
  try {
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const text = seg.text.trim();
      if (!text) continue;
      let voice;
      if (cfg.mode === "dual") {
        voice = seg.speaker === "host" ? cfg.voiceHost : cfg.voiceGuest;
      } else if (cfg.mode === "single-male") {
        voice = cfg.voiceHost;
      } else {
        voice = cfg.voiceGuest;
      }
      const wavPath = path.join(tmpDir, `seg_${seg.idx.toString().padStart(4, "0")}.wav`);
      console.log(`[TTS] [${i + 1}/${segments.length}] idx=${seg.idx} speaker=${seg.speaker} voice=${voice}`);
      const buffer = await ttsRequest(zai, text, voice, cfg.speed);
      fs.writeFileSync(wavPath, buffer);
      produced.push(wavPath);
    }
    const podcastPath = path.join(outDir, "podcast.wav");
    console.log(`[JOIN] Joining ${produced.length} wav files -> ${podcastPath}`);
    joinWavsWave(podcastPath, produced, cfg.pauseMs);
    console.log(`[DONE] podcast.wav -> ${podcastPath}`);
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch (error) {
      console.error(`[WARN] Failed to cleanup temp dir: ${error.message}`);
    }
  }
  console.log("\n[FINAL OUTPUT]");
  console.log(`  \u{1F4C4} podcast_script.md -> ${scriptPath}`);
  console.log(`  \u{1F399}\uFE0F  podcast.wav       -> ${path.join(outDir, "podcast.wav")}`);
}
main().catch((error) => {
  console.error("[FATAL ERROR]", error);
  process.exit(1);
});
