import mongoose from "mongoose";
const deviceschema = mongoose.Schema(
  {
    userid: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    deviceid: { type: String, required: true },
    browser: String,
    os: String,
    device: String,
    ip: String,
    lastused: Date,
    expiresAt: Date,
  },
  { timestamps: true }
);
deviceschema.index({ userid: 1, deviceid: 1 }, { unique: true });
export default mongoose.model("trusteddevice", deviceschema);