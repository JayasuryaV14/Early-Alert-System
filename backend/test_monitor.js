require("dotenv").config();
const connectDB = require("./config/db");
const Portal = require("./models/Portal");
const ping = require("ping");
const axios = require("axios");

async function run() {
  await connectDB();
  
  const portals = await Portal.find();
  if (portals.length === 0) {
    console.log("No portals found in DB!");
    process.exit(0);
  }
  
  const portal = portals[0];
  console.log("Found portal:", portal);
  
  const url = portal.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  console.log("Cleaned URL for monitoring:", url);
  
  const httpStart = Date.now();
  const protocol = url.includes(":") && !url.includes("://") ? "http" : "https";
  
  console.log(`Starting Promise.allSettled with ${protocol}://${url}...`);
  const [pingRes, httpResult] = await Promise.allSettled([
    ping.promise.probe(url, {
      timeout: 2,
      min_reply: 1
    }),
    axios.get(`${protocol}://${url}`, { 
      timeout: 2000,
      validateStatus: () => true
    }).catch((err) => {
      console.log("Axios error caught in promise chain:", err.message);
      return null;
    })
  ]);
  
  console.log("Promise.allSettled finished!");
  console.log("pingRes:", pingRes);
  console.log("httpResult:", httpResult);
  
  const pingData = pingRes.status === 'fulfilled' ? pingRes.value : { alive: false, time: -1, packetLoss: 100 };
  const pingTime = pingData.alive ? (pingData.time || 0) : -1;
  const packetLoss = pingData.packetLoss || (pingData.alive ? 0 : 100);

  let responseTime = -1;
  if (httpResult.status === 'fulfilled' && httpResult.value) {
    responseTime = Date.now() - httpStart;
  }

  let status = "ONLINE";
  if (!pingData.alive || responseTime === -1 || pingTime === -1) {
    status = "OFFLINE";
  } else if (pingTime > 800 || responseTime > 2000 || packetLoss > 5) {
    status = "UNSTABLE";
  }
  
  console.log(`Determined values -> pingTime: ${pingTime}, responseTime: ${responseTime}, packetLoss: ${packetLoss}, status: ${status}`);
  
  portal.ping = pingTime;
  portal.response = responseTime;
  portal.packetLoss = packetLoss;
  portal.status = status;
  portal.lastChecked = new Date().toLocaleTimeString();
  
  console.log("Saving portal to DB...");
  const saved = await portal.save();
  console.log("Saved portal successfully:", saved);
  
  process.exit(0);
}

run().catch(err => {
  console.error("Test failed with error:", err);
  process.exit(1);
});
