import { Server } from "socket.io";

const MAX = 6;
const rooms = new Map();

export const setupSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: { origin: "*" },
    maxHttpBufferSize: 3e6,
  });

  const pub = (p) => ({
    id: p.id, userid: p.userid, name: p.name,
    muted: p.muted, camOff: p.camOff, hand: p.hand, sharing: p.sharing,
  });
  const metaOf = (r) => ({
    hostUserid: r.hostUserid, cohosts: [...r.cohosts],
    locked: r.locked, perms: r.perms,
  });
  const canMod = (r, uid) => r.hostUserid === uid || r.cohosts.has(uid);

  const leave = (socket) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;
    const r = rooms.get(roomId);
    socket.data.roomId = null;
    if (!r) return;
    if (r.participants.has(socket.id)) {
      r.participants.delete(socket.id);
      socket.to(roomId).emit("user-left", { id: socket.id });
    }
    socket.leave(roomId);
    if (r.participants.size === 0) rooms.delete(roomId);
  };

  io.on("connection", (socket) => {
    socket.on("join", ({ roomId, userid, name }) => {
      if (!roomId || !/^[\w-]{4,40}$/.test(roomId) || !userid) {
        return socket.emit("join-error", "Invalid meeting or user");
      }
      let r = rooms.get(roomId);
      if (!r) {
        r = {
          id: roomId, hostUserid: userid, cohosts: new Set(), locked: false,
          perms: { chat: true, screen: true },
          participants: new Map(), members: new Set(), banned: new Set(),
        };
        rooms.set(roomId, r);
      }
      if (r.banned.has(userid)) {
        return socket.emit("join-error", "You were removed from this meeting");
      }
      // refresh / reconnect: purana connection hata do
      for (const [sid, p] of r.participants) {
        if (p.userid === userid && sid !== socket.id) {
          r.participants.delete(sid);
          socket.to(roomId).emit("user-left", { id: sid });
          io.to(sid).emit("replaced");
          io.sockets.sockets.get(sid)?.disconnect(true);
        }
      }
      if (r.locked && !canMod(r, userid) && !r.members.has(userid)) {
        return socket.emit("join-error", "This meeting is locked by the host");
      }
      if (!r.participants.has(socket.id) && r.participants.size >= MAX) {
        return socket.emit("join-error", `Meeting is full (max ${MAX} participants)`);
      }
      const me = {
        id: socket.id, userid, name: String(name || "Guest").slice(0, 40),
        muted: false, camOff: false, hand: false, sharing: false,
      };
      const others = [...r.participants.values()].map(pub);
      r.participants.set(socket.id, me);
      r.members.add(userid);
      socket.join(roomId);
      socket.data.roomId = roomId;
      socket.data.userid = userid;
      socket.emit("joined", { id: socket.id, participants: others, meta: metaOf(r) });
      socket.to(roomId).emit("user-joined", pub(me));
    });

    socket.on("signal", ({ to, data }) => {
      const r = rooms.get(socket.data.roomId);
      if (!r || !r.participants.has(to)) return;
      io.to(to).emit("signal", { from: socket.id, data });
    });

    const update = (patch) => {
      const r = rooms.get(socket.data.roomId);
      const p = r?.participants.get(socket.id);
      if (!p) return;
      Object.assign(p, patch);
      io.to(r.id).emit("peer-update", pub(p));
    };
    socket.on("state", (s) =>
      update({ muted: !!s?.muted, camOff: !!s?.camOff, sharing: !!s?.sharing })
    );
    socket.on("hand", ({ hand }) => update({ hand: !!hand }));

    socket.on("can-screen", (cb) => {
      const r = rooms.get(socket.data.roomId);
      if (typeof cb !== "function") return;
      cb(!!r && (r.perms.screen || canMod(r, socket.data.userid)));
    });

    socket.on("chat", ({ text, file }) => {
      const r = rooms.get(socket.data.roomId);
      const p = r?.participants.get(socket.id);
      if (!p) return;
      if (!r.perms.chat && !canMod(r, p.userid)) {
        return socket.emit("error-msg", "Chat is disabled by the host");
      }
      let f = null;
      if (file && typeof file.data === "string") {
        if (!file.data.startsWith("data:") || file.data.length > 2.2e6) {
          return socket.emit("error-msg", "File is too large or invalid");
        }
        f = { name: String(file.name || "file").slice(0, 100), type: String(file.type || ""), data: file.data };
      }
      const t = String(text || "").slice(0, 1000);
      if (!t && !f) return;
      io.to(r.id).emit("chat", {
        id: Math.random().toString(36).slice(2), from: socket.id,
        name: p.name, text: t, file: f, time: Date.now(),
      });
    });

    socket.on("host", ({ action, target, value }) => {
      const r = rooms.get(socket.data.roomId);
      const uid = socket.data.userid;
      if (!r || !canMod(r, uid)) return;
      const t = r.participants.get(target);
      const isHost = r.hostUserid === uid;
      const protectedTarget =
        t && (t.userid === r.hostUserid || (r.cohosts.has(t.userid) && !isHost));
      if (action === "mute" && t && !protectedTarget) {
        io.to(target).emit("force-mute");
      } else if (action === "remove" && t && !protectedTarget) {
        r.banned.add(t.userid);
        io.to(target).emit("removed");
        io.sockets.sockets.get(target)?.disconnect(true);
      } else if (action === "lock") {
        r.locked = !!value;
        io.to(r.id).emit("meta", metaOf(r));
      } else if (action === "cohost" && isHost && t && t.userid !== r.hostUserid) {
        if (value) r.cohosts.add(t.userid);
        else r.cohosts.delete(t.userid);
        io.to(r.id).emit("meta", metaOf(r));
      } else if (action === "perm" && ["chat", "screen"].includes(target)) {
        r.perms[target] = !!value;
        io.to(r.id).emit("meta", metaOf(r));
      }
    });

    socket.on("disconnect", () => leave(socket));
  });
};