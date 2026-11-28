import express from "express";
import {
  deletecomment, getallcomment, postcomment, editcomment,
  likecomment, dislikecomment, getcaptcha, translatecomment,
} from "../controllers/comment.js";
import {
  reportcomment, getreports, resolvereport, getmodlogs,
} from "../controllers/moderation.js";
import { requireAdmin } from "../middleware/admin.js";

const routes = express.Router();
routes.get("/captcha/new", getcaptcha);
routes.get("/admin/reports", requireAdmin, getreports);
routes.get("/admin/logs", requireAdmin, getmodlogs);
routes.post("/admin/resolve/:id", requireAdmin, resolvereport);
routes.post("/report/:id", reportcomment);
routes.get("/:videoid", getallcomment);
routes.post("/postcomment", postcomment);
routes.delete("/deletecomment/:id", deletecomment);
routes.post("/editcomment/:id", editcomment);
routes.post("/translate/:id", translatecomment);
routes.post("/like/:id", likecomment);
routes.post("/dislike/:id", dislikecomment);
export default routes;