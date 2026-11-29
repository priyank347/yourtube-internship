import mongoose from "mongoose";
const dlschema = mongoose.Schema(
  {
    userid: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    videoid: { type: mongoose.Schema.Types.ObjectId, ref: "videofiles", required: true },
    plan: String,
    day: String, // IST date, quota isi se ginta hai
    status: { type: String, default: "started" }, // started | completed | interrupted | failed
    counted: { type: Boolean, default: true }, // false = quota use nahi hua
    filesize: Number,
    token: String,
    tokenExpires: Date,
    ip: String,
    browser: String,
    os: String,
    device: String,
    deviceid: String,
  },
  { timestamps: true }
);
export default mongoose.model("download", dlschema);