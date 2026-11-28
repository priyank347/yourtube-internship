import express from "express";
import { login, updateprofile, settheme, getloginhistory } from "../controllers/auth.js";
const routes = express.Router();

routes.post("/login", login);
routes.patch("/update/:id", updateprofile);
routes.patch("/theme/:id", settheme);
routes.get("/loginhistory/:id", getloginhistory);
export default routes;