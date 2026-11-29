import express from "express";
import {
  getplans, getmine, createorder, verifypayment,
  markfailed, cancelsub, gethistory,
} from "../controllers/subscription.js";

const routes = express.Router();
routes.get("/plans", getplans);
routes.get("/me/:userid", getmine);
routes.get("/history/:userid", gethistory);
routes.post("/order", createorder);
routes.post("/verify", verifypayment);
routes.post("/failed", markfailed);
routes.post("/cancel", cancelsub);
export default routes;