import ZAI from "z-ai-web-dev-sdk";
async function main(url) {
  try {
    const zai = await ZAI.create();
    const results = await zai.functions.invoke("page_reader", {
      url
    });
    console.log("Web reader invocation succeeded. Results:");
    console.log(JSON.stringify(results, null, 2));
  } catch (err) {
    console.error("page_reader failed:", err?.message || err);
  }
}
main("https://www.google.com");
