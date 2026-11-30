import mongoose from "mongoose";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import download from "../Modals/download.js";
import video from "../Modals/video.js";
import users from "../Modals/Auth.js";
import { PLANS } from "../utils/plans.js";
import { getActive } from "./subscription.js";

const locks = new Set(); // ek user ki do requests ek saath nahi chalengi

const istDay = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);

const parseUA = (ua = "") => {
  const browser = /Edg\/([\d.]+)/.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Unknown";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android"
    : /iPhone|iPad|iOS/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Unknown";
  const device = /iPad|Tablet/.test(ua) ? "Tablet" : /Mobi|Android|iPhone/.test(ua) ? "Mobile" : "Desktop";
  return { browser, os, device };
};

const planOf = async (userid) => {
  const sub = await getActive(userid);
  return sub && PLANS[sub.plan] ? sub.plan : "free";
};

const quotaOf = async (userid, plan) => {
  const p = PLANS[plan];
  const today = istDay();
  const used = await download.countDocuments({ userid, day: today, counted: true });
  const monthUsed = await download.countDocuments({
    userid,
    day: { $regex: `^${today.slice(0, 7)}` },
    counted: true,
  });
  const dayLeft = Math.max(0, p.downloadsPerDay - used);
  const monthLeft = Math.max(0, p.downloadsPerMonth - monthUsed);
  return {
    limit: p.downloadsPerDay,
    used,
    remaining: Math.min(dayLeft, monthLeft),
    monthLimit: p.downloadsPerMonth,
    monthUsed,
    monthRemaining: monthLeft,
  };
};

const nextReset = () => {
  const [y, m, d] = istDay().split("-").map(Number);
  // agle din ka 00:00 IST = pichle din ka 18:30 UTC
  return new Date(Date.UTC(y, m - 1, d + 1, 0, 0, 0) - 5.5 * 3600 * 1000);
};

export const startdownload = async (req, res) => {
  const { userid, videoid, deviceid } = req.body;
  if (!mongoose.Types.ObjectId.isValid(userid) || !mongoose.Types.ObjectId.isValid(videoid)) {
    return res.status(400).json({ message: "Invalid request" });
  }
  if (locks.has(String(userid))) {
    return res.status(429).json({ message: "Another download request is being processed. Please try again." });
  }
  locks.add(String(userid));
  try {
    const user = await users.findById(userid);
    if (!user) return res.status(401).json({ message: "Please sign in to download" });

    const v = await video.findById(videoid);
    if (!v) return res.status(404).json({ message: "This video is not available" });
    const file = path.resolve(v.filepath);
    const uploads = path.resolve("uploads");
    if (!file.startsWith(uploads) || !fs.existsSync(file)) {
      return res.status(404).json({ message: "The video file is not available for download" });
    }
    const size = fs.statSync(file).size;

    const plan = await planOf(userid);
    if (v.premium && plan === "free") {
      return res.status(403).json({ message: "This is a premium video. Upgrade your plan to download it." });
    }
    const today = istDay();
    const token = crypto.randomBytes(24).toString("hex");
    const tokenExpires = new Date(Date.now() + 2 * 60 * 1000);

    // refresh / double click: chal rahi download dobara use hogi
    const running = await download.findOne({
      userid, videoid, status: "started", createdAt: { $gt: new Date(Date.now() - 2 * 60 * 1000) },
    });
    if (running) {
      running.token = token;
      running.tokenExpires = tokenExpires;
      await running.save();
      const q = await quotaOf(userid, plan);
      return res.status(200).json({ token, plan, ...q, duplicate: true });
    }

    // same din me wahi video pehle download ho chuki hai: quota dobara nahi katega
    const already = await download.findOne({ userid, videoid, day: today, counted: true, status: "completed" });

    const q = await quotaOf(userid, plan);
    if (!already && q.remaining <= 0) {
      const monthOver = q.monthRemaining <= 0;
      return res.status(403).json({
        message: monthOver
          ? `You have used all ${q.monthLimit} downloads for this month. The quota resets on the 1st.`
          : plan === "free"
          ? "Free plan allows 1 download per day. Upgrade your plan for more downloads."
          : `You have used all ${q.limit} downloads for today. The quota resets at midnight IST.`,
        plan, ...q, resetsAt: nextReset(),
      });
    }

    const ua = req.headers["user-agent"] || "";
    const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress;
    await download.create({
      userid, videoid, plan, day: today, status: "started",
      counted: !already, filesize: size, token, tokenExpires,
      ip, deviceid, ...parseUA(ua),
    });
    const after = await quotaOf(userid, plan);
    return res.status(200).json({ token, plan, ...after, repeat: !!already });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "Something went wrong" });
  } finally {
    locks.delete(String(userid));
  }
};

export const sendfile = async (req, res) => {
  const { token } = req.params;
  try {
    const rec = await download.findOne({ token, status: "started", tokenExpires: { $gt: new Date() } });
    if (!rec) return res.status(403).json({ message: "Download link expired or not authorised" });
    const v = await video.findById(rec.videoid);
    const file = v ? path.resolve(v.filepath) : null;
    if (!file || !fs.existsSync(file)) {
      rec.status = "failed";
      rec.counted = false;
      await rec.save();
      return res.status(404).json({ message: "File not found" });
    }
    const size = fs.statSync(file).size;
    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Content-Length", size);
    const safe = (v.videotitle || "video").replace(/[^\w\- ]/g, "").slice(0, 80) || "video";
    res.setHeader("Content-Disposition", `attachment; filename="${safe}.mp4"`);
    const stream = fs.createReadStream(file);
    stream.on("error", async () => {
      rec.status = "failed";
      rec.counted = false;
      await rec.save().catch(() => {});
      res.destroy();
    });
    res.on("close", async () => {
      if (res.writableFinished) {
        rec.status = "completed";
        rec.token = undefined;
      } else {
        rec.status = "interrupted"; // quota me nahi ginega
        rec.counted = false;
      }
      await rec.save().catch(() => {});
    });
    stream.pipe(res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.status(500).json({ message: "Something went wrong" });
  }
};

export const mydownloads = async (req, res) => {
  const { userid } = req.params;
  if (!mongoose.Types.ObjectId.isValid(userid)) return res.status(400).json({ message: "Invalid id" });
  try {
    const plan = await planOf(userid);
    const q = await quotaOf(userid, plan);
    const items = await download
      .find({ userid })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate({ path: "videoid", model: "videofiles" });
    return res.status(200).json({ plan, ...q, resetsAt: nextReset(), items });
  } catch (e) {
    return res.status(500).json({ message: "Something went wrong" });
  }
};