import express from "express";
import { startdownload, sendfile, mydownloads } from "../controllers/download.js";
const routes = express.Router();
routes.post("/start", startdownload);
routes.get("/file/:token", sendfile);
routes.get("/me/:userid", mydownloads);
export default routes;