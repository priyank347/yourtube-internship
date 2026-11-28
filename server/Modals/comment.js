import mongoose from "mongoose";
const commentschema = mongoose.Schema(
  {
    userid: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
    videoid: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "videofiles",
      required: true,
    },
    commentbody: { type: String },
    usercommented: { type: String },
    commentedon: { type: Date, default: Date.now },

    // ---- naye fields ----
    userimage: { type: String, default: "" },
    location: { type: String, default: "Unknown" },
    edited: { type: Boolean, default: false },
    editedon: { type: Date, default: null },
    parentid: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "comment",
      default: null,
    },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }],
    dislikes: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }],
    language: { type: String, default: "unknown" },
    isdeleted: { type: Boolean, default: false },
    mentions: [{ type: String }],
    flagged: { type: Boolean, default: false },
    reportcount: { type: Number, default: 0 },
    editversion: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("comment", commentschema);