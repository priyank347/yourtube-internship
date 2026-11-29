import mongoose from "mongoose";
const payschema = mongoose.Schema(
  {
    userid: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    plan: String,
    period: String,
    orderid: { type: String, unique: true },
    paymentid: String,
    invoice: String,
    amount: Number, // rupees
    currency: { type: String, default: "INR" },
    status: { type: String, default: "created" }, // created | paid | failed | cancelled
    failreason: String,
    signatureverified: { type: Boolean, default: false },
    startDate: Date,
    expiryDate: Date,
    renewal: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export default mongoose.model("payment", payschema);