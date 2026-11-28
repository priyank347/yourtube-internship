import mongoose from "mongoose";
import users from "../Modals/Auth.js";

export const requireAdmin = async (req, res, next) => {
  try {
    const id = req.headers["x-user-id"];
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(401).json({ message: "Login required" });
    }
    const u = await users.findById(id);
    const admins = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (!u || !admins.includes(String(u.email).toLowerCase())) {
      return res.status(403).json({ message: "Admin access required" });
    }
    req.admin = u;
    next();
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};