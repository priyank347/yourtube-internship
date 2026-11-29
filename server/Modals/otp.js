import mongoose from "mongoose";
const otpschema = mongoose.Schema(
  {
    userid: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    deviceid: String,
    hash: String,
    attempts: { type: Number, default: 0 },
    expiresAt: Date,
  },
  { timestamps: true }
);
export default mongoose.model("otp", otpschema);