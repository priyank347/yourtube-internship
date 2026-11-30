import mongoose from "mongoose";
const loginschema = mongoose.Schema(
  {
    userid: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    deviceid: String,
    ip: String,
    browser: String,
    os: String,
        city: String,
    state: String,
    country: String,
    device: String,
    useragent: String,
    status: { type: String, default: "success" },
  },
  { timestamps: true }
);
export default mongoose.model("loginhistory", loginschema);