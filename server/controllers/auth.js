import mongoose from "mongoose";
import users from "../Modals/Auth.js";
import loginhistory from "../Modals/loginhistory.js";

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

export const login = async (req, res) => {
  const { email, name, image, record } = req.body;
  try {
    let user = await users.findOne({ email });
    if (!user) user = await users.create({ email, name, image });
    if (record) {
      if (!user.thememanual) {
        user.theme = istTheme();
        await user.save();
      }
      const ua = req.headers["user-agent"] || "";
      const ip =
        (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
        req.socket.remoteAddress;
      await loginhistory.create({ userid: user._id, ip, useragent: ua, ...parseUA(ua) });
    }
    return res.status(200).json({ result: user });
  } catch (error) {
    console.error("Login error:", error);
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

export const getloginhistory = async (req, res) => {
  try {
    const list = await loginhistory
      .find({ userid: req.params.id })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.status(200).json(list);
  } catch (error) {
    return res.status(500).json({ message: "Something went wrong" });
  }
};