import mongoose from "mongoose";
import crypto from "crypto";
import nodemailer from "nodemailer";
import users from "../Modals/Auth.js";
import loginhistory from "../Modals/loginhistory.js";
import otpmodel from "../Modals/otp.js";
import trusteddevice from "../Modals/trusteddevice.js";

const OTP_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const DAY = 24 * 60 * 60 * 1000;
const trustDays = () => Number(process.env.TRUST_DAYS) || 30;

const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");

const parseUA = (ua = "") => {
  const browser = /Edg\/([\d.]+)/.exec(ua)
    ? "Edge " + /Edg\/([\d.]+)/.exec(ua)[1]
    : /Firefox\/([\d.]+)/.exec(ua)
    ? "Firefox " + /Firefox\/([\d.]+)/.exec(ua)[1]
    : /Chrome\/([\d.]+)/.exec(ua)
    ? "Chrome " + /Chrome\/([\d.]+)/.exec(ua)[1]
    : /Version\/([\d.]+).*Safari/.exec(ua)
    ? "Safari " + /Version\/([\d.]+)/.exec(ua)[1]
    : "Unknown";
  const os = /Windows/.test(ua) ? "Windows"
    : /Android/.test(ua) ? "Android"
    : /iPhone|iPad|iOS/.test(ua) ? "iOS"
    : /Mac OS/.test(ua) ? "macOS"
    : /Linux/.test(ua) ? "Linux" : "Unknown";
  const device = /iPad|Tablet/.test(ua) ? "Tablet"
    : /Mobi|Android|iPhone/.test(ua) ? "Mobile" : "Desktop";
  return { browser, os, device };
};

const clientInfo = (req) => {
  const ua = req.headers["user-agent"] || "";
  const ip =
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.socket.remoteAddress;
  return { ua, ip, ...parseUA(ua) };
};

const geoCache = new Map();
const isPrivateIp = (ip = "") =>
  !ip || ip === "::1" || ip.includes("127.0.0.1") || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);

// IP se approximate city/state/country (free API, fail ho to khali)
const geoLookup = async (ip) => {
  const key = isPrivateIp(ip) ? "self" : ip;
  if (geoCache.has(key)) return geoCache.get(key);
  let geo = { city: "", state: "", country: "" };
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3000);
    const url = key === "self" ? "https://ipapi.co/json/" : `https://ipapi.co/${encodeURIComponent(ip)}/json/`;
    const r = await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
    const d = await r.json();
    if (d && d.city) geo = { city: d.city, state: d.region || "", country: d.country_name || "" };
  } catch (e) {}
  if (geo.city) geoCache.set(key, geo);
  return geo;
};

// 5:00 AM se 12:00 PM IST = light, baaki dark
const istTheme = () => {
  const h =
    Number(
      new Intl.DateTimeFormat("en-IN", {
        hour: "numeric",
        hour12: false,
        timeZone: "Asia/Kolkata",
      }).format(new Date())
    ) % 24;
  return h >= 5 && h < 12 ? "light" : "dark";
};

const maskEmail = (e = "") => {
  const [a, b] = e.split("@");
  return `${a.slice(0, 2)}***@${b}`;
};

const needsOtp = async (user, deviceid, ip, geo) => {
  const prior = await loginhistory.countDocuments({ userid: user._id, status: "success" });
  if (prior === 0) return false; // pehla login
  const dev = await trusteddevice.findOne({
    userid: user._id,
    deviceid,
    expiresAt: { $gt: new Date() },
  });
  if (!dev) return true; // naya browser/device
  const knownIp = await loginhistory.exists({ userid: user._id, status: "success", ip });
  if (!knownIp) return true; // naya IP
  if (geo?.city) {
    const hasGeo = await loginhistory.exists({
      userid: user._id, status: "success", city: { $nin: [null, ""] },
    });
    if (hasGeo) {
      const knownPlace = await loginhistory.exists({
        userid: user._id, status: "success", city: geo.city, state: geo.state,
      });
      if (!knownPlace) return true; // naya city/state
    }
  }
  return false;
};

const issueOtp = async (user, deviceid) => {
  const code = String(crypto.randomInt(100000, 1000000));
  await otpmodel.deleteMany({ userid: user._id });
  await otpmodel.create({
    userid: user._id,
    deviceid,
    hash: sha(code),
    expiresAt: new Date(Date.now() + OTP_MINUTES * 60 * 1000),
  });
  try {
    const mailer = nodemailer.createTransport({
      service: "gmail",
      auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
    });
    await mailer.sendMail({
      from: `"YourTube" <${process.env.MAIL_USER}>`,
      to: user.email,
      subject: "Your YourTube verification code",
      text: `Your verification code is ${code}. It is valid for ${OTP_MINUTES} minutes. If this was not you, please ignore this email.`,
    });
  } catch (e) {
    console.error("mail error:", e.message);
    throw new Error("MAIL");
  }
};

// login poora hone par: theme, history, trusted device
const finalize = async (user, req, deviceid, trust) => {
  const c = clientInfo(req);
  const geo = await geoLookup(c.ip);
  if (!user.thememanual) {
    user.theme = istTheme();
    await user.save();
  }
  await loginhistory.create({
    userid: user._id, deviceid, ip: c.ip, useragent: c.ua,
    browser: c.browser, os: c.os, device: c.device, status: "success",
    city: geo.city, state: geo.state, country: geo.country,
  });
  await trusteddevice.findOneAndUpdate(
    { userid: user._id, deviceid },
    {
      $set: {
        browser: c.browser, os: c.os, device: c.device, ip: c.ip,
        lastused: new Date(),
        expiresAt: new Date(Date.now() + (trust ? trustDays() : 1) * DAY),
      },
    },
    { upsert: true }
  );
  return user;
};

export const login = async (req, res) => {
  const { email, name, image, record, deviceid } = req.body;
  if (!email || !deviceid) {
    return res.status(400).json({ message: "Email and device id are required" });
  }
  try {
    let user = await users.findOne({ email });
    const isNew = !user;
    if (!user) user = await users.create({ email, name, image });

    const c = clientInfo(req);
    const geo = await geoLookup(c.ip);
    const need = isNew ? false : await needsOtp(user, deviceid, c.ip, geo);

    if (need) {
      const existing = await otpmodel.findOne({ userid: user._id });
      const live = existing && existing.expiresAt > new Date();
      const justSent = existing && Date.now() - existing.createdAt.getTime() < 20000;
      if (!live || (record && !justSent)) {
        await issueOtp(user, deviceid);
        await loginhistory.create({
          userid: user._id, deviceid, ip: c.ip, useragent: c.ua,
          browser: c.browser, os: c.os, device: c.device, status: "otp_required",
          city: geo.city, state: geo.state, country: geo.country,
        });
      }
      return res.status(200).json({
        otpRequired: true,
        userid: user._id,
        email: maskEmail(user.email),
      });
    }

    if (record || isNew) await finalize(user, req, deviceid, true);
    return res.status(200).json({ result: user });
  } catch (error) {
    console.error("Login error:", error);
    if (error.message === "MAIL") {
      return res.status(500).json({ message: "Could not send the verification email. Please try again." });
    }
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const verifyotp = async (req, res) => {
  const { userid, code, deviceid, trust } = req.body;
  if (!mongoose.Types.ObjectId.isValid(userid) || !code || !deviceid) {
    return res.status(400).json({ message: "Invalid request" });
  }
  try {
    const rec = await otpmodel.findOne({ userid });
    if (!rec || rec.expiresAt < new Date() || rec.deviceid !== deviceid) {
      return res.status(400).json({ message: "Code expired. Please request a new one." });
    }
    const c = clientInfo(req);
    if (rec.attempts >= MAX_ATTEMPTS) {
      await otpmodel.deleteOne({ _id: rec._id });
      return res.status(429).json({ message: "Too many wrong attempts. Please request a new code." });
    }
    if (rec.hash !== sha(String(code).trim())) {
      rec.attempts += 1;
      await rec.save();
      await loginhistory.create({
        userid, deviceid, ip: c.ip, useragent: c.ua,
        browser: c.browser, os: c.os, device: c.device, status: "otp_failed",
      });
      return res.status(400).json({
        message: `Incorrect code. ${MAX_ATTEMPTS - rec.attempts} attempt(s) left.`,
      });
    }
    await otpmodel.deleteOne({ _id: rec._id });
    const user = await users.findById(userid);
    await finalize(user, req, deviceid, !!trust);
    return res.status(200).json({ result: user });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const resendotp = async (req, res) => {
  const { userid, deviceid } = req.body;
  if (!mongoose.Types.ObjectId.isValid(userid) || !deviceid) {
    return res.status(400).json({ message: "Invalid request" });
  }
  try {
    const rec = await otpmodel.findOne({ userid });
    if (rec && Date.now() - rec.createdAt.getTime() < 30000) {
      return res.status(429).json({ message: "Please wait 30 seconds before requesting a new code." });
    }
    const user = await users.findById(userid);
    if (!user) return res.status(404).json({ message: "User not found" });
    await issueOtp(user, deviceid);
    return res.status(200).json({ sent: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Could not send the verification email." });
  }
};

export const getsecurity = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: "Invalid id" });
  }
  try {
    const history = await loginhistory.find({ userid: id }).sort({ createdAt: -1 }).limit(30);
    const devices = await trusteddevice.find({ userid: id }).sort({ lastused: -1 });
    return res.status(200).json({ history, devices });
  } catch (error) {
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const removedevice = async (req, res) => {
  const { id, did } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(did)) {
    return res.status(400).json({ message: "Invalid id" });
  }
  try {
    await trusteddevice.findOneAndDelete({ _id: did, userid: id });
    return res.status(200).json({ removed: true });
  } catch (error) {
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const updateprofile = async (req, res) => {
  const { id: _id } = req.params;
  const { channelname, description } = req.body;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(500).json({ message: "User unavailable..." });
  }
  try {
    const updatedata = await users.findByIdAndUpdate(
      _id,
      { $set: { channelname, description } },
      { new: true }
    );
    return res.status(201).json(updatedata);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const settheme = async (req, res) => {
  const { id } = req.params;
  const { theme } = req.body;
  if (!mongoose.Types.ObjectId.isValid(id) || !["light", "dark"].includes(theme)) {
    return res.status(400).json({ message: "Invalid request" });
  }
  try {
    const u = await users.findByIdAndUpdate(
      id,
      { $set: { theme, thememanual: true } },
      { new: true }
    );
    return res.status(200).json(u);
  } catch (error) {
    return res.status(500).json({ message: "Something went wrong" });
  }
};