import video from "../Modals/video.js";
import like from "../Modals/like.js";
import dislike from "../Modals/dislike.js";

const getcounts = async (videoId) => {
  const likes = await like.countDocuments({ videoid: videoId });
  const dislikes = await dislike.countDocuments({ videoid: videoId });
  await video.findByIdAndUpdate(videoId, { Like: likes, Dislike: dislikes });
  return { likes, dislikes };
};

export const handlelike = async (req, res) => {
  const { userId } = req.body;
  const { videoId } = req.params;
  try {
    const exisitinglike = await like.findOne({ viewer: userId, videoid: videoId });
    if (exisitinglike) {
      await like.findByIdAndDelete(exisitinglike._id);
      await video.findByIdAndUpdate(videoId, { $inc: { Like: -1 } });
    } else {
      await like.create({ viewer: userId, videoid: videoId });
      await video.findByIdAndUpdate(videoId, { $inc: { Like: 1 } });
      const olddislike = await dislike.findOne({ viewer: userId, videoid: videoId });
      if (olddislike) {
        await dislike.findByIdAndDelete(olddislike._id);
        await video.findByIdAndUpdate(videoId, { $inc: { Dislike: -1 } });
      }
    }
    const c = await getcounts(videoId);
    return res.status(200).json({ liked: !exisitinglike, ...c });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const handledislike = async (req, res) => {
  const { userId } = req.body;
  const { videoId } = req.params;
  try {
    const existing = await dislike.findOne({ viewer: userId, videoid: videoId });
    if (existing) {
      await dislike.findByIdAndDelete(existing._id);
      await video.findByIdAndUpdate(videoId, { $inc: { Dislike: -1 } });
    } else {
      await dislike.create({ viewer: userId, videoid: videoId });
      await video.findByIdAndUpdate(videoId, { $inc: { Dislike: 1 } });
      const oldlike = await like.findOne({ viewer: userId, videoid: videoId });
      if (oldlike) {
        await like.findByIdAndDelete(oldlike._id);
        await video.findByIdAndUpdate(videoId, { $inc: { Like: -1 } });
      }
    }
    const c = await getcounts(videoId);
    return res.status(200).json({ disliked: !existing, ...c });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getstatus = async (req, res) => {
  const { videoId, userId } = req.params;
  try {
    const l = await like.findOne({ viewer: userId, videoid: videoId });
    const d = await dislike.findOne({ viewer: userId, videoid: videoId });
    return res.status(200).json({ liked: !!l, disliked: !!d });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getallLikedVideo = async (req, res) => {
  const { userId } = req.params;
  try {
    const likevideo = await like
      .find({ viewer: userId })
      .populate({ path: "videoid", model: "videofiles" })
      .exec();
    return res.status(200).json(likevideo);
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};