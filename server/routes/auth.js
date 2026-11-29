import express from "express";
import {
  login, verifyotp, resendotp, updateprofile, settheme,
  getsecurity, removedevice,
} from "../controllers/auth.js";
const routes = express.Router();

routes.post("/login", login);
routes.post("/verify-otp", verifyotp);
routes.post("/resend-otp", resendotp);
routes.patch("/update/:id", updateprofile);
routes.patch("/theme/:id", settheme);
routes.get("/security/:id", getsecurity);
routes.delete("/trusted/:id/:did", removedevice);
export default routes;