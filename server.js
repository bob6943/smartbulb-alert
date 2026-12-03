// SmartBulb alert server (Render free tier).
// ESP32 -> POST /alert -> FCM topic "smartbulb_alerts" -> app notification.
const express = require("express");
const crypto = require("crypto");
const admin = require("firebase-admin");

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
});

const SECRET = process.env.ALERT_SECRET || "";
const app = express();
app.use(express.json());

function sameSecret(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(SECRET);
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

app.get("/", (req, res) => res.send("ok"));

app.post("/alert", async (req, res) => {
  const { secret, type, v } = req.body || {};
  if (!sameSecret(secret)) return res.status(401).send("unauthorized");

  const volt = v != null && !isNaN(Number(v)) ? Number(v).toFixed(0) : "?";
  let title, body;
  if (type === "low") {
    title = "⚠️ Low Voltage";
    body = `Supply voltage sirf ${volt} V hai`;
  } else if (type === "high") {
    title = "⚠️ High Voltage";
    body = `Supply voltage ${volt} V hai (bahut zyada)`;
  } else if (type === "normal") {
    title = "✅ Voltage normal";
    body = `Voltage wapas normal: ${volt} V`;
  } else {
    return res.status(400).send("bad type");
  }

  try {
    await admin.messaging().send({
      topic: "smartbulb_alerts",
      notification: { title, body },
      android: { priority: "high", notification: { channelId: "voltage_alerts" } },
    });
    res.send("sent");
  } catch (e) {
    console.error("FCM error:", e.message);
    res.status(500).send("fcm error");
  }
});

app.listen(process.env.PORT || 3000, () => console.log("alert server up"));
