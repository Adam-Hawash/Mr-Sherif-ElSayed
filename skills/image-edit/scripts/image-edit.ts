import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
async function main(imageSource, prompt, size, outFile) {
  try {
    const zai = await ZAI.create();
    const response = await zai.images.generations.edit({
      prompt,
      images: [{ url: imageSource }],
      // Array of objects with url property
      size
    });
    const base64 = response?.data?.[0]?.base64;
    if (!base64) {
      console.error("No image data returned by the API");
      console.log("Full response:", JSON.stringify(response, null, 2));
      return;
    }
    const buffer = Buffer.from(base64, "base64");
    fs.writeFileSync(outFile, buffer);
    console.log(`Edited image saved to ${outFile}`);
  } catch (err) {
    console.error("Image editing failed:", err?.message || err);
  }
}
main(
  "https://example.com/photo.jpg",
  // or use: 'data:image/jpeg;base64,/9j/4AAQ...'
  "Transform this photo to have a sunset background with warm golden tones",
  "1024x1024",
  "./output.png"
);
