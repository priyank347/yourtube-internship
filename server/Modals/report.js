import mongoose from "mongoose";
const reportschema = mongoose.Schema(
  {
    commentid: { type: mongoose.Schema.Types.ObjectId, ref: "comment", required: true },
    reporterid: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    reason: { type: String, enum: ["spam", "harassment", "offensive"], required: true },
    status: { type: String, enum: ["pending", "dismissed", "actioned"], default: "pending" },
  },
  { timestamps: true }
);
// ek user ek comment ko sirf ek baar report kar sakta hai (duplicate reports block)
reportschema.index({ commentid: 1, reporterid: 1 }, { unique: true });

export default mongoose.model("report", reportschema);