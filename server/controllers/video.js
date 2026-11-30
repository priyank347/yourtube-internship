import mongoose from "mongoose";
import video from "../Modals/video.js";
import { getActive } from "./subscription.js";

export const uploadvideo = async (req, res) => {
  if (req.file === undefined) {
    return res
      .status(404)
      .json({ message: "plz upload a mp4 video file only" });
  } else {
    try {
      const file = new video({
        videotitle: req.body.videotitle,
        filename: req.file.originalname,
        filepath: req.file.path,
        filetype: req.file.mimetype,
        filesize: req.file.size,
        videochanel: req.body.videochanel,
        uploader: req.body.uploader,
        premium: req.body.premium === "true",
      });
      await file.save();
      return res.status(201).json("file uploaded successfully");
    } catch (error) {
      console.error(" error:", error);
      return res.status(500).json({ message: "Something went wrong" });
    }
  }
};

export const getallvideo = async (req, res) => {
  try {
    const files = await video.find();
    return res.status(200).send(files);
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const checkaccess = async (req, res) => {
  const { id, userid } = req.params;
  try {
    const v = await video.findById(id);
    if (!v) return res.status(404).json({ message: "Video not found" });
    if (!v.premium) return res.status(200).json({ allowed: true, premium: false });
    if (!mongoose.Types.ObjectId.isValid(userid)) {
      return res.status(200).json({ allowed: false, premium: true, plan: "free" });
    }
    const sub = await getActive(userid);
    const plan = sub?.plan || "free";
    return res.status(200).json({ allowed: plan !== "free", premium: true, plan });
  } catch (error) {
    return res.status(500).json({ message: "Something went wrong" });
  }
};