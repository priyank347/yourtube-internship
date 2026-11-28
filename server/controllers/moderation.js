import mongoose from "mongoose";
import comment from "../Modals/comment.js";
import report from "../Modals/report.js";
import modlog from "../Modals/modlog.js";

const REASONS = ["spam", "harassment", "offensive"];

export const reportcomment = async (req, res) => {
  const { id: _id } = req.params;
  const { userid, reason } = req.body;
  if (!mongoose.Types.ObjectId.isValid(_id) || !mongoose.Types.ObjectId.isValid(userid)) {
    return res.status(400).json({ message: "Invalid id" });
  }
  if (!REASONS.includes(reason)) {
    return res.status(400).json({ message: "Please select a valid reason" });
  }
  try {
    const found = await comment.findById(_id);
    if (!found || found.isdeleted) {
      return res.status(404).json({ message: "Comment not found" });
    }
    if (String(found.userid) === String(userid)) {
      return res.status(400).json({ message: "You cannot report your own comment" });
    }
    try {
      await report.create({ commentid: _id, reporterid: userid, reason });
    } catch (e) {
      if (e.code === 11000) {
        return res.status(409).json({ message: "You have already reported this comment" });
      }
      throw e;
    }
    // sirf flag karte hain, auto-delete nahi
    const pending = await report.countDocuments({ commentid: _id, status: "pending" });
    await comment.findByIdAndUpdate(_id, { $set: { flagged: true, reportcount: pending } });
    return res.status(200).json({ reported: true });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getreports = async (req, res) => {
  try {
    const flagged = await comment.find({ flagged: true }).lean();
    const ids = flagged.map((c) => c._id);
    const reps = await report.find({ commentid: { $in: ids }, status: "pending" }).lean();
    const data = flagged.map((c) => {
      const mine = reps.filter((r) => String(r.commentid) === String(c._id));
      const reasons = {};
      mine.forEach((r) => (reasons[r.reason] = (reasons[r.reason] || 0) + 1));
      return { comment: c, reportcount: mine.length, reasons, reports: mine };
    });
    data.sort((a, b) => b.reportcount - a.reportcount);
    return res.status(200).json(data);
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const resolvereport = async (req, res) => {
  const { id: _id } = req.params;
  const { action, note } = req.body; // "dismiss" | "remove"
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "Invalid id" });
  }
  if (!["dismiss", "remove"].includes(action)) {
    return res.status(400).json({ message: "Invalid action" });
  }
  try {
    const found = await comment.findById(_id);
    if (!found) return res.status(404).json({ message: "Comment not found" });

    const resolved = await report.updateMany(
      { commentid: _id, status: "pending" },
      { $set: { status: action === "remove" ? "actioned" : "dismissed" } }
    );

    if (action === "remove") {
      await comment.findByIdAndUpdate(_id, {
        $set: {
          isdeleted: true,
          commentbody: "[Removed by moderator]",
          flagged: false,
          reportcount: 0,
          likes: [],
          dislikes: [],
        },
      });
    } else {
      await comment.findByIdAndUpdate(_id, { $set: { flagged: false, reportcount: 0 } });
    }

    await modlog.create({
      adminid: req.admin._id,
      adminemail: req.admin.email,
      commentid: _id,
      action,
      note: note || "",
      originalbody: found.commentbody,
      reportsresolved: resolved.modifiedCount,
    });
    return res.status(200).json({ done: true, action });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getmodlogs = async (req, res) => {
  try {
    const logs = await modlog.find().sort({ createdAt: -1 }).limit(100).lean();
    return res.status(200).json(logs);
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};