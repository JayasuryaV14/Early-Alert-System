const ping = require("ping");
const axios = require("axios");

async function run() {
  console.log("Starting ping and axios test...");
  
  const url = "github.com";
  const httpStart = Date.now();
  
  console.log("Probing ping...");
  try {
    const pingRes = await ping.promise.probe(url, {
      timeout: 2,
      min_reply: 1
    });
    console.log("Ping finished:", pingRes);
  } catch (err) {
    console.error("Ping failed:", err);
  }

  console.log("Requesting axios...");
  try {
    const httpRes = await axios.get("https://github.com", {
      timeout: 2000,
      validateStatus: () => true
    });
    console.log("Axios finished, status:", httpRes.status, "time:", Date.now() - httpStart);
  } catch (err) {
    console.error("Axios failed:", err.message);
  }
}

run();
