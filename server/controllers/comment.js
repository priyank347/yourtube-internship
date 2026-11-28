import comment from "../Modals/comment.js";
import mongoose from "mongoose";

// 15 minute (milliseconds me)
const EDIT_DELETE_LIMIT = 15 * 60 * 1000;
const MAX_LENGTH = 500;

export const postcomment = async (req, res) => {
  const {
    userid, videoid, commentbody, usercommented,
    userimage, location, parentid,
  } = req.body;

  if (!commentbody || !commentbody.trim()) {
    return res.status(400).json({ message: "Comment cannot be empty" });
  }
  if (commentbody.length > MAX_LENGTH) {
    return res
      .status(400)
      .json({ message: `Comment max ${MAX_LENGTH} characters ka ho sakta hai` });
  }

  try {
    const newcomment = new comment({
      userid,
      videoid,
      commentbody: commentbody.trim(),
      usercommented,
      userimage,
      location,
      parentid: parentid || null,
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
    if (!found) {
      return res.status(404).json({ message: "Comment not found" });
    }
    if (String(found.userid) !== String(userid)) {
      return res.status(403).json({ message: "You can delete only your own comment" });
    }
    if (Date.now() - new Date(found.createdAt).getTime() > EDIT_DELETE_LIMIT) {
      return res.status(403).json({ message: "Delete time limit (15 min) is over" });
    }
    await comment.findByIdAndDelete(_id);
    return res.status(200).json({ comment: true });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const editcomment = async (req, res) => {
  const { id: _id } = req.params;
  const { commentbody, userid } = req.body;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(404).send("comment unavailable");
  }
  if (!commentbody || !commentbody.trim() || commentbody.length > MAX_LENGTH) {
    return res.status(400).json({ message: "Invalid comment text" });
  }
  try {
    const found = await comment.findById(_id);
    if (!found) {
      return res.status(404).json({ message: "Comment not found" });
    }
    if (String(found.userid) !== String(userid)) {
      return res.status(403).json({ message: "You can edit only your own comment" });
    }
    if (Date.now() - new Date(found.createdAt).getTime() > EDIT_DELETE_LIMIT) {
      return res.status(403).json({ message: "Edit time limit (15 min) is over" });
    }
    const updated = await comment.findByIdAndUpdate(
      _id,
      { $set: { commentbody: commentbody.trim(), edited: true, editedon: new Date() } },
      { new: true }
    );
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