import mongoose from "mongoose";
const modlogschema = mongoose.Schema(
  {
    adminid: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    adminemail: { type: String },
    commentid: { type: mongoose.Schema.Types.ObjectId, required: true },
    action: { type: String, enum: ["dismiss", "remove"], required: true },
    note: { type: String, default: "" },
    originalbody: { type: String, default: "" }, // record ke liye
    reportsresolved: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("modlog", modlogschema);