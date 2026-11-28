const BASE = "http://localhost:5000/comment";
const VIDEO = "507f1f77bcf86cd799439012";
const OWNER = "507f1f77bcf86cd799439011";
const ADMIN_ID = process.argv[2]; // apni asli user _id

const call = async (method, path, body, headers = {}) => {
  const r = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await r.json(); } catch {}
  return { status: r.status, data };
};

const check = (name, got, want) =>
  console.log(`${got === want ? "PASS" : "FAIL"}  ${name}  (got ${got}, want ${want})`);

const mk = async (text, parentid) => {
  await call("POST", "/postcomment", {
    userid: OWNER, videoid: VIDEO, commentbody: text,
    usercommented: "Test", parentid,
  });
  const list = (await call("GET", `/${VIDEO}`)).data;
  return list.find((c) => c.commentbody === text)?._id;
};

const run = async () => {
  if (!ADMIN_ID) return console.log("Usage: node test-chunk2.mjs <ADMIN_USER_ID>");
  const t = Date.now();
  const P = await mk(`parent ${t}`);
  const E = await mk(`edit ${t}`);
  const D = await mk(`dp ${t}`);
  console.log("ids:", { P, E, D });

  const adm = { "x-user-id": ADMIN_ID };
  const u1 = "507f1f77bcf86cd799439021";

  check("R1 report", (await call("POST", `/report/${P}`, { userid: u1, reason: "spam" })).status, 200);
  check("R2 duplicate", (await call("POST", `/report/${P}`, { userid: u1, reason: "spam" })).status, 409);
  check("R3 bad reason", (await call("POST", `/report/${P}`, { userid: "507f1f77bcf86cd799439022", reason: "hate" })).status, 400);
  check("R4 own comment", (await call("POST", `/report/${P}`, { userid: OWNER, reason: "spam" })).status, 400);
  check("A1 no header", (await call("GET", "/admin/reports")).status, 401);
  check("A2 admin", (await call("GET", "/admin/reports", null, adm)).status, 200);
  check("A3 non-admin", (await call("GET", "/admin/reports", null, { "x-user-id": OWNER })).status, 403);
  check("M1 dismiss", (await call("POST", `/admin/resolve/${P}`, { action: "dismiss", note: "ok" }, adm)).status, 200);
  await call("POST", `/report/${P}`, { userid: "507f1f77bcf86cd799439023", reason: "spam" });
  check("M3 remove", (await call("POST", `/admin/resolve/${P}`, { action: "remove", note: "t" }, adm)).status, 200);
  check("M2 logs", (await call("GET", "/admin/logs", null, adm)).status, 200);
  await new Promise((r) => setTimeout(r, 61000)); // rate limit window reset
  const R = await mk(`dp reply ${t}`, D);
  const del = await call("DELETE", `/deletecomment/${D}`, { userid: OWNER });
  check("D1 soft delete", del.data.softDeleted === true ? 200 : 0, 200);
  check("D2 delete reply", (await call("DELETE", `/deletecomment/${R}`, { userid: OWNER })).status, 200);

  check("E1 edit v0", (await call("POST", `/editcomment/${E}`, { userid: OWNER, commentbody: "edit one", version: 0 })).status, 200);
  check("E2 conflict", (await call("POST", `/editcomment/${E}`, { userid: OWNER, commentbody: "edit two", version: 0 })).status, 409);
  check("E3 abusive", (await call("POST", `/editcomment/${E}`, { userid: OWNER, commentbody: "you are a bitch", version: 1 })).status, 400);
};
run();