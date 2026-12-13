import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
async function create() {
  try {
    const zai = await ZAI.create();
    console.log("Creating video generation task...");
    const task = await zai.video.generations.create({
      prompt: "A cat is playing with a ball.",
      quality: "speed",
      with_audio: false,
      size: "1920x1080",
      fps: 30,
      duration: 5
    });
    console.log(`Task created!`);
    console.log(`Task ID: ${task.id}`);
    console.log(`Task Status: ${task.task_status}`);
    console.log(`Model: ${task.model || "N/A"}`);
    return { zai, task };
  } catch (err) {
    console.error("Video generation failed:", err?.message || err);
    throw err;
  }
}
async function createFromImage(imagePath) {
  try {
    const zai = await ZAI.create();
    console.log("Creating image-to-video generation task...");
    console.log(`Reading image from: ${imagePath}`);
    const imageBuffer = fs.readFileSync(imagePath);
    const imageExt = imagePath.split(".").pop()?.toLowerCase() || "";
    const mimeTypeMap = {
      "jpg": "image/jpeg",
      "jpeg": "image/jpeg",
      "png": "image/png",
      "gif": "image/gif",
      "webp": "image/webp",
      "bmp": "image/bmp"
    };
    const mimeType = mimeTypeMap[imageExt] || "image/jpeg";
    const base64Image = `data:${mimeType};base64,${imageBuffer.toString("base64")}`;
    console.log(`Image format detected: ${mimeType}`);
    console.log(`Image converted to base64 (${base64Image.substring(0, 50)}...)`);
    const task = await zai.video.generations.create({
      image_url: base64Image,
      // Use base64 with correct MIME type
      prompt: "Animate this scene with gentle motion",
      quality: "quality",
      size: "1920x1080",
      fps: 30,
      duration: 5
    });
    console.log(`Task created!`);
    console.log(`Task ID: ${task.id}`);
    console.log(`Task Status: ${task.task_status}`);
    console.log(`Model: ${task.model || "N/A"}`);
    return { zai, task };
  } catch (err) {
    console.error("Image-to-video generation failed:", err?.message || err);
    throw err;
  }
}
async function query(zai, taskId) {
  try {
    let result = await zai.async.result.query(taskId);
    if (result.task_status === "SUCCESS") {
      console.log("\nTask completed immediately, fetching result...");
      displayResult(result);
      return result;
    }
    console.log("\nPolling for result...");
    let pollCount = 0;
    const maxPolls = 30;
    const pollInterval = 1e4;
    while (result.task_status === "PROCESSING" && pollCount < maxPolls) {
      pollCount++;
      console.log(`Poll ${pollCount}/${maxPolls}: Status is ${result.task_status}, waiting ${pollInterval / 1e3}s...`);
      await new Promise((resolve) => setTimeout(resolve, pollInterval));
      result = await zai.async.result.query(taskId);
    }
    displayResult(result);
    return result;
  } catch (err) {
    console.error("Query failed:", err?.message || err);
    throw err;
  }
}
async function main() {
  try {
    const { zai, task } = await create();
    await query(zai, task.id);
  } catch (err) {
    console.error("Video generation failed:", err?.message || err);
    process.exit(1);
  }
}
function displayResult(result) {
  console.log("\n=== Result ===");
  console.log(`Task Status: ${result.task_status}`);
  console.log(`Model: ${result.model || "N/A"}`);
  console.log(`Request ID: ${result.request_id || "N/A"}`);
  if (result.task_status === "SUCCESS") {
    const videoUrl = result.video_result?.[0]?.url || result.video_url || result.url || result.video;
    if (videoUrl) {
      console.log(`
\u2705 Video generated successfully!`);
      console.log(`Video URL: ${videoUrl}`);
      console.log(`
You can open this URL in your browser or download it.`);
    } else {
      console.log(`
\u26A0\uFE0F Task completed but video URL not found in response.`);
      console.log(`Full response:`, JSON.stringify(result, null, 2));
    }
  } else if (result.task_status === "PROCESSING") {
    console.log(`
\u23F3 Task is still processing. Please try again later.`);
    console.log(`Task ID: ${result.id || "N/A"}`);
  } else if (result.task_status === "FAIL") {
    console.log(`
\u274C Task failed.`);
    console.log(`Full response:`, JSON.stringify(result, null, 2));
  }
}
main();
