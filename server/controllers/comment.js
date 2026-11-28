import comment from "../Modals/comment.js";
import mongoose from "mongoose";
import crypto from "crypto";
import { checkContent, extractMentions } from "../utils/moderation.js";

const recentPosts = new Map(); // userid -> post attempts ke timestamps
const captchas = new Map();    // id -> { answer, exp }

const makeCaptcha = () => {
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  const id = crypto.randomUUID();
  captchas.set(id, { answer: String(a + b), exp: Date.now() + 5 * 60 * 1000 });
  return { id, question: `${a} + ${b} = ?` };
};

export const getcaptcha = (req, res) => res.status(200).json(makeCaptcha());

// 15 minute (milliseconds me)
const EDIT_DELETE_LIMIT = 15 * 60 * 1000;
const MAX_LENGTH = 500;

export const postcomment = async (req, res) => {
  const {
    userid, videoid, commentbody, usercommented,
    userimage, location, parentid, captchaId, captchaAnswer,
  } = req.body;

  if (!commentbody || !commentbody.trim()) {
    return res.status(400).json({ message: "Comment cannot be empty" });
  }
  if (commentbody.length > MAX_LENGTH) {
    return res.status(400).json({ message: `Comment max ${MAX_LENGTH} characters ka ho sakta hai` });
  }
  if (!mongoose.Types.ObjectId.isValid(userid) || !mongoose.Types.ObjectId.isValid(videoid)) {
    return res.status(400).json({ message: "Invalid user or video" });
  }
  const body = commentbody.trim();

  // 1. content moderation
  const bad = checkContent(body);
  if (bad) return res.status(400).json({ message: bad });

  // 2. rate limit (60 sec me) + CAPTCHA
  const now = Date.now();
  const key = String(userid);
  const list = (recentPosts.get(key) || []).filter((t) => now - t < 60000);
  list.push(now);
  recentPosts.set(key, list);
  if (list.length > 6) {
    return res.status(429).json({ message: "Too many comments. Please wait a minute." });
  }
  if (list.length > 3) {
    const c = captchas.get(captchaId);
    if (!c || c.exp < now || c.answer !== String(captchaAnswer).trim()) {
      return res.status(428).json({
        message: "Please solve the CAPTCHA to continue",
        captchaRequired: true,
        captcha: makeCaptcha(),
      });
    }
    captchas.delete(captchaId);
  }

  try {
    // 3. duplicate check (10 min)
    const dup = await comment.findOne({
      userid,
      videoid,
      commentbody: { $regex: `^${body.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      createdAt: { $gt: new Date(now - 10 * 60 * 1000) },
    });
    if (dup) {
      return res.status(409).json({ message: "Duplicate comment detected" });
    }

    // 4. reply validation (reply ka reply bhi top comment ke neeche jayega)
    let finalParent = null;
    if (parentid) {
      if (!mongoose.Types.ObjectId.isValid(parentid)) {
        return res.status(400).json({ message: "Invalid parent comment" });
      }
      const parent = await comment.findById(parentid);
      if (!parent || String(parent.videoid) !== String(videoid)) {
        return res.status(404).json({ message: "Parent comment not found" });
      }
      finalParent = parent.parentid || parent._id;
    }

    const newcomment = new comment({
      userid, videoid, commentbody: body, usercommented,
      userimage, location,
      parentid: finalParent,
      mentions: extractMentions(body),
    });
    await newcomment.save();
    return res.status(200).json({ comment: true });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getallcomment = async (req, res) => {
  const { videoid } = req.params;
  const { sort } = req.query;
  try {
    const list = await comment.find({ videoid: videoid }).lean();

    const replyCount = {};
    list.forEach((c) => {
      if (c.parentid) {
        const key = String(c.parentid);
        replyCount[key] = (replyCount[key] || 0) + 1;
      }
    });

    const score = (c) =>
      c.likes.length * 2 - c.dislikes.length + (replyCount[String(c._id)] || 0);

    if (sort === "oldest") {
      list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (sort === "liked") {
      list.sort((a, b) => b.likes.length - a.likes.length);
    } else if (sort === "relevant") {
      list.sort((a, b) => score(b) - score(a));
    } else {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return res.status(200).json(list);
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const deletecomment = async (req, res) => {
  const { id: _id } = req.params;
  const { userid } = req.body;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(404).send("comment unavailable");
  }
  try {
    const found = await comment.findById(_id);
    if (!found || found.isdeleted) {
      return res.status(404).json({ message: "Comment not found" });
    }
    if (String(found.userid) !== String(userid)) {
      return res.status(403).json({ message: "You can delete only your own comment" });
    }
    if (Date.now() - new Date(found.createdAt).getTime() > EDIT_DELETE_LIMIT) {
      return res.status(403).json({ message: "Delete time limit (15 min) is over" });
    }

    const replies = await comment.countDocuments({ parentid: _id });
    if (replies > 0) {
      // replies bachi hain: soft delete, thread nahi tootega
      await comment.findByIdAndUpdate(_id, {
        $set: {
          isdeleted: true,
          commentbody: "[This comment was deleted]",
          usercommented: "[deleted]",
          userimage: "",
          likes: [],
          dislikes: [],
        },
      });
      return res.status(200).json({ comment: true, softDeleted: true });
    }

    await comment.findByIdAndDelete(_id);
    // agar parent pehle soft-deleted tha aur ab koi reply nahi bachi, to use bhi hata do
    if (found.parentid) {
      const p = await comment.findById(found.parentid);
      if (p && p.isdeleted) {
        const left = await comment.countDocuments({ parentid: p._id });
        if (left === 0) await comment.findByIdAndDelete(p._id);
      }
    }
    return res.status(200).json({ comment: true });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const editcomment = async (req, res) => {
  const { id: _id } = req.params;
  const { commentbody, userid, version } = req.body;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(404).send("comment unavailable");
  }
  if (!commentbody || !commentbody.trim() || commentbody.length > MAX_LENGTH) {
    return res.status(400).json({ message: "Invalid comment text" });
  }
  const body = commentbody.trim();
  const bad = checkContent(body);
  if (bad) return res.status(400).json({ message: bad });

  try {
    const found = await comment.findById(_id);
    if (!found || found.isdeleted) {
      return res.status(404).json({ message: "Comment not found" });
    }
    if (String(found.userid) !== String(userid)) {
      return res.status(403).json({ message: "You can edit only your own comment" });
    }
    if (Date.now() - new Date(found.createdAt).getTime() > EDIT_DELETE_LIMIT) {
      return res.status(403).json({ message: "Edit time limit (15 min) is over" });
    }
    const current = found.editversion || 0;
    if (version !== undefined && Number(version) !== current) {
      return res.status(409).json({
        message: "This comment was changed elsewhere. Please refresh and try again.",
      });
    }
    // atomic update: sirf tab chalega jab beech me kisi ne comment na badla ho
    const updated = await comment.findOneAndUpdate(
      { _id, editversion: current === 0 ? { $in: [0, null] } : current },
      {
        $set: { commentbody: body, edited: true, editedon: new Date() },
        $inc: { editversion: 1 },
      },
      { new: true }
    );
    if (!updated) {
      return res.status(409).json({
        message: "This comment was changed elsewhere. Please refresh and try again.",
      });
    }
    return res.status(200).json(updated);
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};
export const likecomment = async (req, res) => {
  const { id: _id } = req.params;
  const { userid } = req.body;
  if (!mongoose.Types.ObjectId.isValid(_id) || !mongoose.Types.ObjectId.isValid(userid)) {
    return res.status(400).json({ message: "Invalid id" });
  }
  try {
    const found = await comment.findById(_id);
    if (!found) return res.status(404).json({ message: "Comment not found" });

    const alreadyLiked = found.likes.some((u) => String(u) === String(userid));
    if (alreadyLiked) {
      found.likes.pull(userid);
    } else {
      found.likes.addToSet(userid);
      found.dislikes.pull(userid);
    }
    await found.save();
    return res.status(200).json({ likes: found.likes.length, dislikes: found.dislikes.length });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const dislikecomment = async (req, res) => {
  const { id: _id } = req.params;
  const { userid } = req.body;
  if (!mongoose.Types.ObjectId.isValid(_id) || !mongoose.Types.ObjectId.isValid(userid)) {
    return res.status(400).json({ message: "Invalid id" });

  }
  try {
    const found = await comment.findById(_id);
    if (!found) return res.status(404).json({ message: "Comment not found" });

    const alreadyDisliked = found.dislikes.some((u) => String(u) === String(userid));
    if (alreadyDisliked) {
      found.dislikes.pull(userid);
    } else {
      found.dislikes.addToSet(userid);
      found.likes.pull(userid);
    }
    await found.save();
    return res.status(200).json({ likes: found.likes.length, dislikes: found.dislikes.length });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};
export const translatecomment = async (req, res) => {
  const { id: _id } = req.params;
  const { target } = req.body;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "Invalid id" });
  }
  if (!target || !/^[a-zA-Z-]{2,7}$/.test(target)) {
    return res.status(400).json({ message: "Invalid target language" });
  }
  try {
    const found = await comment.findById(_id);
    if (!found || found.isdeleted) {
      return res.status(404).json({ message: "Comment not found" });
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${target}&dt=t&q=${encodeURIComponent(found.commentbody)}`;
    const r = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!r.ok) throw new Error("Translation service error");
    const data = await r.json();
    const translated = data[0].map((s) => s[0]).join("");
    const detected = data[2] || "unknown";
    if (found.language !== detected) {
      await comment.findByIdAndUpdate(_id, { $set: { language: detected } });
    }
    // original comment database me waisa hi rehta hai
    return res.status(200).json({
      translated,
      detected,
      sameLanguage: detected === target.split("-")[0],
    });
  } catch (error) {
    console.error("translate error:", error.message);
    return res.status(502).json({
      message: "Translation is unavailable right now. The original comment is shown.",
    });
  }
};