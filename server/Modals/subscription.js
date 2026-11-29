import mongoose from "mongoose";
const subschema = mongoose.Schema(
  {
    userid: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, unique: true },
    plan: { type: String, default: "free" },
    period: String,
    startDate: Date,
    expiryDate: Date,
    status: { type: String, default: "active" }, // active | cancelled | expired
    autorenew: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export default mongoose.model("subscription", subschema);