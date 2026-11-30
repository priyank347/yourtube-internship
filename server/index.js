
import dns from "dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bodyParser from "body-parser";
import mongoose from "mongoose";
import userroutes from "./routes/auth.js";
import videoroutes from "./routes/video.js";
import likeroutes from "./routes/like.js";
import watchlaterroutes from "./routes/watchlater.js";
import historyrroutes from "./routes/history.js";
import commentroutes from "./routes/comment.js";
import subscriptionroutes from "./routes/subscription.js";
import downloadroutes from "./routes/download.js";
import { setupSocket } from "./socket.js";
import video from "./Modals/video.js";
import { getActive } from "./controllers/subscription.js";

dotenv.config();
const app = express();
import path from "path";
import fs from "fs";
fs.mkdirSync("uploads", { recursive: true });
app.use(cors());
app.use(express.json({ limit: "30mb", extended: true }));
app.use(express.urlencoded({ limit: "30mb", extended: true }));
// premium videos ki file sirf paid plan wale user ko milegi (?uid=<userid>)
app.use(
  "/uploads",
  async (req, res, next) => {
    try {
      const name = decodeURIComponent(req.path.replace(/^\//, ""));
      const v = await video.findOne({
        filepath: { $in: [`uploads/${name}`, `uploads\\${name}`] },
        premium: true,
      });
      if (!v) return next();
      const uid = req.query.uid;
      if (!uid || !mongoose.Types.ObjectId.isValid(uid)) {
        return res.status(403).json({ message: "Premium content. Upgrade your plan." });
      }
      const sub = await getActive(uid);
      if (!sub || sub.plan === "free") {
        return res.status(403).json({ message: "Premium content. Upgrade your plan." });
      }
      next();
    } catch (e) {
      return res.status(500).json({ message: "Something went wrong" });
    }
  },
  express.static(path.join("uploads"))
);
app.get("/", (req, res) => {
  res.send("You tube backend is working");
});
app.use(bodyParser.json());
app.use("/user", userroutes);
app.use("/video", videoroutes);
app.use("/like", likeroutes);
app.use("/watch", watchlaterroutes);
app.use("/history", historyrroutes);
app.use("/comment", commentroutes);
app.use("/subscription", subscriptionroutes);
app.use("/download", downloadroutes);
const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`server running on port ${PORT}`);
});
setupSocket(server);
const DBURL = process.env.DB_URL;
mongoose
  .connect(DBURL)
  .then(() => {
    console.log("Mongodb connected");
  })
  .catch((error) => {
    console.log(error);
  });
