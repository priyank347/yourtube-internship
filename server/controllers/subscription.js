import mongoose from "mongoose";
import crypto from "crypto";
import nodemailer from "nodemailer";
import Razorpay from "razorpay";
import subscription from "../Modals/subscription.js";
import payment from "../Modals/payment.js";
import users from "../Modals/Auth.js";
import { PLANS, PERIODS } from "../utils/plans.js";

const DAY = 24 * 60 * 60 * 1000;
// dotenv imports ke baad load hota hai, isliye keys function ke andar padhte hain
const rz = () =>
  new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });

// expired plan ko Free par laata hai (user data aur history safe rehte hain)
export const getActive = async (userid) => {
  let sub = await subscription.findOne({ userid });
  if (sub && sub.plan !== "free" && sub.expiryDate && sub.expiryDate < new Date()) {
    sub.plan = "free";
    sub.status = "expired";
    sub.autorenew = false;
    await sub.save();
  }
  return sub;
};

// har 10 min me expired subscriptions automatic downgrade
setInterval(async () => {
  try {
    await subscription.updateMany(
      { plan: { $ne: "free" }, expiryDate: { $lt: new Date() } },
      { $set: { plan: "free", status: "expired", autorenew: false } }
    );
  } catch (e) {}
}, 10 * 60 * 1000);

export const getplans = (req, res) => res.status(200).json({ plans: PLANS, periods: PERIODS });

export const getmine = async (req, res) => {
  const { userid } = req.params;
  if (!mongoose.Types.ObjectId.isValid(userid)) return res.status(400).json({ message: "Invalid id" });
  try {
    const sub = await getActive(userid);
    if (!sub || sub.plan === "free") {
      return res.status(200).json({ plan: "free", status: "active", features: PLANS.free.features });
    }
    const daysLeft = Math.max(0, Math.ceil((sub.expiryDate - Date.now()) / DAY));
    return res.status(200).json({
      plan: sub.plan, period: sub.period, startDate: sub.startDate,
      expiryDate: sub.expiryDate, status: sub.status, autorenew: sub.autorenew,
      daysLeft, nextRenewal: sub.autorenew ? sub.expiryDate : null,
      features: PLANS[sub.plan].features,
    });
  } catch (e) {
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const createorder = async (req, res) => {
  const { userid, plan, period } = req.body;
  if (!mongoose.Types.ObjectId.isValid(userid)) return res.status(400).json({ message: "Invalid user" });
  if (!PLANS[plan] || plan === "free" || !PERIODS[period]) {
    return res.status(400).json({ message: "Invalid plan or period" });
  }
  const amount = PLANS[plan].price[period];
  try {
    const user = await users.findById(userid);
    if (!user) return res.status(404).json({ message: "User not found" });

    // duplicate payment attempt: 10 min ke andar wahi order dobara use hoga
    const open = await payment.findOne({
      userid, plan, period, status: "created",
      createdAt: { $gt: new Date(Date.now() - 10 * 60 * 1000) },
    });
    if (open) {
      return res.status(200).json({
        orderId: open.orderid, amount: amount * 100, currency: "INR",
        keyId: process.env.RAZORPAY_KEY_ID,
      });
    }
    const order = await rz().orders.create({
      amount: amount * 100, currency: "INR",
      receipt: `yt_${Date.now()}`, notes: { userid, plan, period },
    });
    await payment.create({ userid, plan, period, orderid: order.id, amount, currency: "INR" });
    return res.status(200).json({
      orderId: order.id, amount: amount * 100, currency: "INR",
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (e) {
    console.error("order error:", e?.error?.description || e.message);
    return res.status(502).json({ message: "Could not start the payment. Please try again." });
  }
};

const sendInvoice = async (user, rec) => {
  const mailer = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
  });
  const d = (x) => new Date(x).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  await mailer.sendMail({
    from: `"YourTube" <${process.env.MAIL_USER}>`,
    to: user.email,
    subject: `Payment receipt and invoice ${rec.invoice}`,
    text:
`Hi ${user.name || ""},

Thank you for subscribing to YourTube ${PLANS[rec.plan].name}.

Invoice number: ${rec.invoice}
Plan: ${PLANS[rec.plan].name} (${rec.period})
Amount paid: ${rec.currency} ${rec.amount}
Payment ID: ${rec.paymentid}
Order ID: ${rec.orderid}
Status: Paid
Valid from: ${d(rec.startDate)}
Valid until: ${d(rec.expiryDate)}
${rec.renewal ? "This payment renewed your existing plan.\n" : ""}
Need help? Reply to this email or write to ${process.env.MAIL_USER}.

YourTube Team`,
  });
};

export const verifypayment = async (req, res) => {
  const { userid, orderId, paymentId, signature } = req.body;
  if (!mongoose.Types.ObjectId.isValid(userid) || !orderId || !paymentId || !signature) {
    return res.status(400).json({ message: "Invalid request" });
  }
  try {
    const rec = await payment.findOne({ orderid: orderId, userid });
    if (!rec) return res.status(404).json({ message: "Order not found" });
    if (rec.status === "paid") return res.status(200).json({ already: true, invoice: rec.invoice });

    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    const ok =
      expected.length === String(signature).length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(signature)));
    if (!ok) {
      await payment.updateOne({ _id: rec._id, status: { $ne: "paid" } }, { $set: { status: "failed", failreason: "Signature verification failed" } });
      return res.status(400).json({ message: "Payment verification failed. No plan was activated." });
    }

    // sirf ek request payment ko "paid" bana sakti hai (double activation se bachav)
    const claimed = await payment.findOneAndUpdate(
      { _id: rec._id, status: { $ne: "paid" } },
      { $set: { status: "paid", paymentid: paymentId, signatureverified: true, failreason: "" } },
      { new: true }
    );
    if (!claimed) return res.status(200).json({ already: true, invoice: rec.invoice });

    const current = await getActive(userid);
    const now = new Date();
    const renewal = !!(current && current.plan === rec.plan && current.expiryDate > now);
    const start = renewal ? current.expiryDate : now;
    const expiry = new Date(start.getTime() + PERIODS[rec.period] * DAY);
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
    const invoice = `INV-${ymd}-${String(rec._id).slice(-6).toUpperCase()}`;

    claimed.invoice = invoice;
    claimed.startDate = start;
    claimed.expiryDate = expiry;
    claimed.renewal = renewal;
    await claimed.save();

    await subscription.findOneAndUpdate(
      { userid },
      {
        $set: {
          plan: rec.plan, period: rec.period,
          startDate: renewal ? current.startDate : now,
          expiryDate: expiry, status: "active", autorenew: true,
        },
      },
      { upsert: true }
    );

    let emailSent = true;
    try {
      const user = await users.findById(userid);
      await sendInvoice(user, claimed);
    } catch (e) {
      emailSent = false;
      console.error("invoice mail error:", e.message);
    }
    return res.status(200).json({ activated: true, invoice, expiryDate: expiry, emailSent });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const markfailed = async (req, res) => {
  const { userid, orderId, reason, cancelled } = req.body;
  if (!mongoose.Types.ObjectId.isValid(userid) || !orderId) return res.status(400).json({ message: "Invalid request" });
  try {
    await payment.updateOne(
      { orderid: orderId, userid, status: "created" },
      { $set: { status: cancelled ? "cancelled" : "failed", failreason: reason || (cancelled ? "Cancelled by user" : "Payment failed") } }
    );
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ message: "Something went wrong" });
  }
};

// cancel: access expiry tak rehta hai, renewal band
export const cancelsub = async (req, res) => {
  const { userid } = req.body;
  if (!mongoose.Types.ObjectId.isValid(userid)) return res.status(400).json({ message: "Invalid id" });
  try {
    const sub = await getActive(userid);
    if (!sub || sub.plan === "free") return res.status(400).json({ message: "You have no active paid plan" });
    sub.autorenew = false;
    sub.status = "cancelled";
    await sub.save();
    return res.status(200).json({ cancelled: true, expiryDate: sub.expiryDate });
  } catch (e) {
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const gethistory = async (req, res) => {
  const { userid } = req.params;
  if (!mongoose.Types.ObjectId.isValid(userid)) return res.status(400).json({ message: "Invalid id" });
  try {
    const list = await payment
      .find({ userid, status: { $in: ["paid", "failed", "cancelled"] } })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.status(200).json(list);
  } catch (e) {
    return res.status(500).json({ message: "Something went wrong" });
  }
};