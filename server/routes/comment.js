import express from "express";
import {
  deletecomment, getallcomment, postcomment, editcomment,
  likecomment, dislikecomment, getcaptcha,
} from "../controllers/comment.js";

const routes = express.Router();
routes.get("/captcha/new", getcaptcha);
routes.get("/:videoid", getallcomment);
routes.post("/postcomment", postcomment);
routes.delete("/deletecomment/:id", deletecomment);
routes.post("/editcomment/:id", editcomment);
routes.post("/like/:id", likecomment);
routes.post("/dislike/:id", dislikecomment);
export default routes;