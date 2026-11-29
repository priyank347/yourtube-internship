import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { io, Socket } from "socket.io-client";
import { toast } from "sonner";
import {
  Mic, MicOff, Video, VideoOff, MonitorUp, PhoneOff, Users, MessageSquare,
  Hand, SwitchCamera, Copy, Lock, Unlock, Send, Paperclip,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUser } from "@/lib/AuthContext";

const ICE = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];
const EMOJIS = ["👍", "😂", "❤️", "👏", "🎉", "😮"];
const fmt = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h ? h + ":" : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(sec).padStart(2, "0")}`;
};

function Tile({ stream, name, muted, camOff, speaking, hand, sharing, quality, isLocal }: any) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream || null;
  }, [stream]);
  const dot: any = { good: "bg-green-500", fair: "bg-amber-500", poor: "bg-red-500", connecting: "bg-gray-400" };
  return (
    <div className={`relative bg-neutral-900 rounded-lg overflow-hidden aspect-video ${speaking ? "ring-2 ring-green-500" : ""}`}>
      <video ref={ref} autoPlay playsInline muted={isLocal} className={`w-full h-full ${sharing ? "object-contain" : "object-cover"} ${camOff && !sharing ? "hidden" : ""}`} />
      {camOff && !sharing && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-neutral-700 text-white text-2xl flex items-center justify-center">
            {name?.[0]?.toUpperCase()}
          </div>
        </div>
      )}
      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent p-2 flex items-center gap-2 text-white text-xs">
        {muted ? <MicOff className="w-4 h-4 text-red-400" /> : <Mic className="w-4 h-4" />}
        {camOff && <VideoOff className="w-4 h-4 text-red-400" />}
        <span className="truncate">{name}{isLocal ? " (You)" : ""}</span>
        {sharing && <span className="bg-blue-600 px-1.5 rounded">Presenting</span>}
        <span className="flex-1" />
        {hand && <span title="Hand raised">✋</span>}
        {!isLocal && quality && <span title={`Connection: ${quality}`} className={`w-2.5 h-2.5 rounded-full ${dot[quality]}`} />}
      </div>
    </div>
  );
}

export default function Room() {
  const router = useRouter();
  const room = router.query.room as string | undefined;
  const { user } = useUser();

  const sref = useRef<Socket | null>(null);
  const local = useRef<MediaStream | null>(null);
  const screen = useRef<MediaStream | null>(null);
  const pcs = useRef<Record<string, RTCPeerConnection>>({});
  const chain = useRef<Record<string, Promise<any>>>({});
  const facing = useRef<"user" | "environment">("user");
  const st = useRef({ muted: false, camOff: false, sharing: false });
  const joinedAt = useRef(0);
  const adapted = useRef<Record<string, boolean>>({});
  const acRef = useRef<AudioContext | null>(null);
  const analyzers = useRef<Record<string, { an: AnalyserNode; sid: string }>>({});

  const [localView, setLocalView] = useState<MediaStream | null>(null);
  const [peers, setPeers] = useState<Record<string, any>>({});
  const [meta, setMeta] = useState<any>({ hostUserid: "", cohosts: [], locked: false, perms: { chat: true, screen: true } });
  const [myId, setMyId] = useState("");
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [hand, setHand] = useState(false);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [panel, setPanel] = useState<"chat" | "people" | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [speaking, setSpeaking] = useState<Record<string, boolean>>({});
  const [quality, setQuality] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("Connecting...");

  const myUid = user?._id;
  const isHost = meta.hostUserid === myUid;
  const isMod = isHost || meta.cohosts.includes(myUid);

  const pushState = () => sref.current?.emit("state", { ...st.current });

  const closePeers = () => {
    Object.values(pcs.current).forEach((pc) => pc.close());
    pcs.current = {};
    chain.current = {};
    adapted.current = {};
  };

  const getMedia = async () => {
    const audio = { noiseSuppression: true, echoCancellation: true, autoGainControl: true };
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio,
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    } catch {
      try {
        toast.error("Camera unavailable or permission denied. Joining with audio only.");
        return await navigator.mediaDevices.getUserMedia({ audio });
      } catch {
        toast.error("Microphone and camera access denied. You can still watch and chat.");
        return new MediaStream();
      }
    }
  };

  const leaveCall = () => {
    router.push("/call");
  };

  // ---------- start ----------
  useEffect(() => {
    if (!room || !myUid) return;
    let cancelled = false;
    let s: Socket | null = null;

    const createPC = (id: string) => {
      const pc = new RTCPeerConnection({ iceServers: ICE });
      pcs.current[id] = pc;
      const ls = local.current;
      const cur = screen.current;
      const audioTrack = ls?.getAudioTracks()[0];
      const videoTrack = cur?.getVideoTracks()[0] || ls?.getVideoTracks()[0];
      if (audioTrack) pc.addTrack(audioTrack, ls as MediaStream);
      else pc.addTransceiver("audio", { direction: "recvonly" });
      if (videoTrack) pc.addTrack(videoTrack, ls as MediaStream);
      else pc.addTransceiver("video", { direction: "recvonly" });
      pc.onicecandidate = (e) => {
        if (e.candidate) s?.emit("signal", { to: id, data: { candidate: e.candidate } });
      };
      pc.ontrack = (e) => {
        setPeers((p) => (p[id] ? { ...p, [id]: { ...p[id], stream: e.streams[0] } } : p));
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") {
          pc.createOffer({ iceRestart: true })
            .then((o) => pc.setLocalDescription(o).then(() => s?.emit("signal", { to: id, data: { sdp: pc.localDescription } })))
            .catch(() => {});
        }
      };
      return pc;
    };

    (async () => {
      const stream = await getMedia();
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      local.current = stream;
      setLocalView(stream);
      if (stream.getAudioTracks().length === 0) {
        st.current.muted = true;
        setMuted(true);
      }
      if (stream.getVideoTracks().length === 0) {
        st.current.camOff = true;
        setCamOff(true);
      }

      s = io(process.env.BACKEND_URL as string, { transports: ["websocket", "polling"] });
      sref.current = s;

      s.on("connect", () => {
        setMyId(s!.id as string);
        s!.emit("join", { roomId: room, userid: myUid, name: user?.name || "Guest" });
      });
      s.on("disconnect", () => setStatus("Connection lost. Reconnecting..."));
      s.on("join-error", (m: string) => {
        toast.error(m);
        router.push("/call");
      });
      s.on("replaced", () => {
        toast.info("You joined this meeting from another tab.");
        router.push("/call");
      });
      s.on("removed", () => {
        toast.error("You were removed from the meeting by the host.");
        router.push("/call");
      });
      s.on("force-mute", () => {
        local.current?.getAudioTracks().forEach((t) => (t.enabled = false));
        st.current.muted = true;
        setMuted(true);
        pushState();
        toast.info("The host muted you.");
      });
      s.on("error-msg", (m: string) => toast.error(m));
      s.on("meta", (m: any) => setMeta(m));

      s.on("joined", async ({ participants, meta }: any) => {
        closePeers();
        if (!joinedAt.current) joinedAt.current = Date.now();
        setMeta(meta);
        setStatus("");
        const map: Record<string, any> = {};
        participants.forEach((p: any) => (map[p.id] = p));
        setPeers(map);
        pushState();
        for (const p of participants) {
          try {
            const pc = createPC(p.id);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            s!.emit("signal", { to: p.id, data: { sdp: pc.localDescription } });
          } catch (e) {
            console.error(e);
          }
        }
      });
      s.on("user-joined", (p: any) => {
        setPeers((prev) => ({ ...prev, [p.id]: p }));
        toast.info(`${p.name} joined`);
      });
      s.on("user-left", ({ id }: any) => {
        pcs.current[id]?.close();
        delete pcs.current[id];
        setPeers((prev) => {
          const n = { ...prev };
          delete n[id];
          return n;
        });
      });
      s.on("peer-update", (p: any) => {
        setPeers((prev) => (prev[p.id] ? { ...prev, [p.id]: { ...prev[p.id], ...p } } : prev));
      });
      s.on("signal", ({ from, data }: any) => {
        chain.current[from] = (chain.current[from] || Promise.resolve()).then(async () => {
          try {
            const pc = pcs.current[from] || createPC(from);
            if (data.sdp) {
              await pc.setRemoteDescription(data.sdp);
              if (data.sdp.type === "offer") {
                const ans = await pc.createAnswer();
                await pc.setLocalDescription(ans);
                s!.emit("signal", { to: from, data: { sdp: pc.localDescription } });
              }
            } else if (data.candidate) {
              await pc.addIceCandidate(data.candidate);
            }
          } catch (e) {
            console.error("signal error", e);
          }
        });
      });
      s.on("chat", (m: any) => setMsgs((prev) => [...prev, m]));
    })();

    return () => {
      cancelled = true;
      s?.disconnect();
      sref.current = null;
      closePeers();
      local.current?.getTracks().forEach((t) => t.stop());
      screen.current?.getTracks().forEach((t) => t.stop());
      local.current = null;
      screen.current = null;
      joinedAt.current = 0;
    };
  }, [room, myUid]);

  // ---------- call duration ----------
  useEffect(() => {
    const t = setInterval(() => {
      if (joinedAt.current) setSeconds(Math.floor((Date.now() - joinedAt.current) / 1000));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // ---------- speaking indicator ----------
  useEffect(() => {
    const all: Record<string, MediaStream | undefined> = { me: localView || undefined };
    Object.entries(peers).forEach(([k, v]) => (all[k] = v.stream));
    Object.entries(all).forEach(([k, stream]) => {
      if (!stream || stream.getAudioTracks().length === 0) return;
      if (analyzers.current[k]?.sid === stream.id) return;
      try {
        if (!acRef.current) acRef.current = new AudioContext();
        const an = acRef.current.createAnalyser();
        an.fftSize = 512;
        acRef.current.createMediaStreamSource(stream).connect(an);
        analyzers.current[k] = { an, sid: stream.id };
      } catch {}
    });
  }, [peers, localView]);

  useEffect(() => {
    const t = setInterval(() => {
      const next: Record<string, boolean> = {};
      Object.entries(analyzers.current).forEach(([k, { an }]) => {
        const d = new Uint8Array(an.fftSize);
        an.getByteTimeDomainData(d);
        let sum = 0;
        d.forEach((v) => {
          const x = (v - 128) / 128;
          sum += x * x;
        });
        next[k] = Math.sqrt(sum / d.length) > 0.04;
      });
      setSpeaking((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    }, 300);
    return () => clearInterval(t);
  }, []);

  // ---------- connection quality + low-bandwidth adaptation ----------
  useEffect(() => {
    const adapt = async (id: string, pc: RTCPeerConnection, poor: boolean) => {
      if (adapted.current[id] === poor) return;
      adapted.current[id] = poor;
      for (const sender of pc.getSenders()) {
        if (sender.track?.kind !== "video") continue;
        const p: any = sender.getParameters();
        if (!p.encodings || !p.encodings.length) p.encodings = [{}];
        if (poor) {
          p.encodings[0].maxBitrate = 250000;
          p.encodings[0].scaleResolutionDownBy = 2;
        } else {
          delete p.encodings[0].maxBitrate;
          p.encodings[0].scaleResolutionDownBy = 1;
        }
        try { await sender.setParameters(p); } catch {}
      }
    };
    const t = setInterval(async () => {
      const q: Record<string, string> = {};
      for (const [id, pc] of Object.entries(pcs.current)) {
        if (pc.connectionState !== "connected") {
          q[id] = "connecting";
          continue;
        }
        try {
          const stats = await pc.getStats();
          let rtt = 0, lost = 0, recv = 0;
          stats.forEach((r: any) => {
            if (r.type === "candidate-pair" && r.nominated && r.state === "succeeded" && r.currentRoundTripTime) {
              rtt = r.currentRoundTripTime * 1000;
            }
            if (r.type === "inbound-rtp" && r.kind === "video") {
              lost += r.packetsLost || 0;
              recv += r.packetsReceived || 0;
            }
          });
          const loss = recv + lost ? lost / (recv + lost) : 0;
          const lbl = rtt > 400 || loss > 0.1 ? "poor" : rtt > 150 || loss > 0.03 ? "fair" : "good";
          q[id] = lbl;
          adapt(id, pc, lbl === "poor");
        } catch {}
      }
      setQuality(q);
    }, 4000);
    return () => clearInterval(t);
  }, []);

  // ---------- controls ----------
  const replaceVideo = async (track: MediaStreamTrack | null) => {
    for (const pc of Object.values(pcs.current)) {
      const sender = pc.getSenders().find((x) => x.track?.kind === "video") ||
        pc.getTransceivers().find((x) => x.receiver.track.kind === "video")?.sender;
      try { await sender?.replaceTrack(track); } catch {}
    }
  };

  const toggleMic = () => {
    const tracks = local.current?.getAudioTracks() || [];
    if (!tracks.length) return toast.error("No microphone available");
    const next = !muted;
    tracks.forEach((t) => (t.enabled = !next));
    st.current.muted = next;
    setMuted(next);
    pushState();
  };

  const toggleCam = () => {
    const tracks = local.current?.getVideoTracks() || [];
    if (!tracks.length) return toast.error("No camera available");
    const next = !camOff;
    tracks.forEach((t) => (t.enabled = !next));
    st.current.camOff = next;
    setCamOff(next);
    pushState();
  };

  const switchCamera = async () => {
    try {
      const next = facing.current === "user" ? "environment" : "user";
      const ns = await navigator.mediaDevices.getUserMedia({ video: { facingMode: next } });
      const nt = ns.getVideoTracks()[0];
      nt.enabled = !camOff;
      const old = local.current?.getVideoTracks()[0];
      if (old) {
        local.current?.removeTrack(old);
        old.stop();
      }
      local.current?.addTrack(nt);
      facing.current = next;
      if (!screen.current) {
        await replaceVideo(nt);
        setLocalView(new MediaStream(local.current!.getTracks()));
      }
    } catch {
      toast.error("Could not switch the camera on this device.");
    }
  };

  const stopShare = async () => {
    screen.current?.getTracks().forEach((t) => t.stop());
    screen.current = null;
    await replaceVideo(local.current?.getVideoTracks()[0] || null);
    setLocalView(local.current ? new MediaStream(local.current.getTracks()) : null);
    st.current.sharing = false;
    setSharing(false);
    pushState();
  };

  const startShare = () => {
    if (sharing) return stopShare();
    if (!navigator.mediaDevices?.getDisplayMedia) return toast.error("Screen sharing is not supported on this device.");
    sref.current?.emit("can-screen", async (ok: boolean) => {
      if (!ok) return toast.error("The host has disabled screen sharing.");
      try {
        const ds = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const track = ds.getVideoTracks()[0];
        track.onended = () => stopShare();
        screen.current = ds;
        await replaceVideo(track);
        setLocalView(new MediaStream([track, ...(local.current?.getAudioTracks() || [])]));
        st.current.sharing = true;
        setSharing(true);
        pushState();
      } catch {
        toast.info("Screen sharing was cancelled.");
      }
    });
  };

  const toggleHand = () => {
    const next = !hand;
    setHand(next);
    sref.current?.emit("hand", { hand: next });
  };

  const hostAct = (action: string, target?: string, value?: any) =>
    sref.current?.emit("host", { action, target, value });

  const sendChat = (file?: any) => {
    if (!text.trim() && !file) return;
    sref.current?.emit("chat", { text: text.trim(), file });
    setText("");
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 1.5 * 1024 * 1024) {
      toast.error("File must be under 1.5 MB");
    } else {
      const r = new FileReader();
      r.onload = () => sendChat({ name: f.name, type: f.type, data: r.result });
      r.readAsDataURL(f);
    }
    e.target.value = "";
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Meeting link copied");
    } catch {
      toast.error("Could not copy. Copy the address bar link instead.");
    }
  };

  if (!user) return <main className="flex-1 p-6">Please sign in to join the call.</main>;

  const people = Object.values(peers);
  const roleOf = (uid: string) => (uid === meta.hostUserid ? "Host" : meta.cohosts.includes(uid) ? "Co-host" : "");
  const btn = "h-11 w-11 rounded-full flex items-center justify-center shrink-0";

  return (
    <main className="flex-1 min-w-0 p-2 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">Meeting: {room}</span>
        <span className="text-gray-500">{fmt(seconds)}</span>
        <span className="text-gray-500">{people.length + 1} participant(s)</span>
        {meta.locked && <span className="text-amber-600">Locked</span>}
        {status && <span className="text-amber-600">{status}</span>}
        <Button size="sm" variant="secondary" onClick={copyLink}>
          <Copy className="w-4 h-4" /> Copy link
        </Button>
      </div>

      <div className="flex flex-col lg:flex-row gap-3">
        <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 content-start">
          <Tile isLocal stream={localView} name={user.name} muted={muted} camOff={camOff} sharing={sharing} hand={hand} speaking={speaking.me} />
          {people.map((p: any) => (
            <Tile key={p.id} stream={p.stream} name={p.name} muted={p.muted} camOff={p.camOff} sharing={p.sharing} hand={p.hand} speaking={speaking[p.id]} quality={quality[p.id]} />
          ))}
        </div>

        {panel && (
          <aside className="lg:w-80 border rounded-lg p-3 space-y-3 max-h-[70vh] overflow-y-auto">
            {panel === "people" ? (
              <>
                <h2 className="font-medium">Participants ({people.length + 1})</h2>
                {[{ id: myId, userid: myUid, name: user.name + " (You)", muted, hand }, ...people].map((p: any) => (
                  <div key={p.id || "me"} className="text-sm border-b pb-2 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate flex-1">{p.name}</span>
                      {roleOf(p.userid) && <span className="text-xs bg-gray-100 px-1.5 rounded">{roleOf(p.userid)}</span>}
                      {p.hand && <span>✋</span>}
                      {p.muted ? <MicOff className="w-4 h-4 text-red-500" /> : <Mic className="w-4 h-4" />}
                    </div>
                    {isMod && p.id !== myId && p.userid !== meta.hostUserid && (
                      <div className="flex flex-wrap gap-1">
                        <Button size="sm" variant="secondary" onClick={() => hostAct("mute", p.id)}>Mute</Button>
                        <Button size="sm" variant="secondary" onClick={() => hostAct("remove", p.id)}>Remove</Button>
                        {isHost && (
                          <Button size="sm" variant="secondary" onClick={() => hostAct("cohost", p.id, !meta.cohosts.includes(p.userid))}>
                            {meta.cohosts.includes(p.userid) ? "Remove co-host" : "Make co-host"}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {isMod && (
                  <div className="space-y-2 text-sm pt-2">
                    <h3 className="font-medium">Host controls</h3>
                    <Button size="sm" variant="secondary" onClick={() => hostAct("lock", undefined, !meta.locked)}>
                      {meta.locked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                      {meta.locked ? "Unlock meeting" : "Lock meeting"}
                    </Button>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={meta.perms.chat} onChange={(e) => hostAct("perm", "chat", e.target.checked)} />
                      Allow participants to chat
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={meta.perms.screen} onChange={(e) => hostAct("perm", "screen", e.target.checked)} />
                      Allow participants to share screen
                    </label>
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 className="font-medium">In-call chat</h2>
                <div className="space-y-2 min-h-[120px]">
                  {msgs.length === 0 && <p className="text-sm text-gray-500 italic">No messages yet.</p>}
                  {msgs.map((m) => (
                    <div key={m.id} className="text-sm break-words">
                      <span className="font-medium">{m.from === myId ? "You" : m.name}</span>{" "}
                      <span className="text-xs text-gray-500">{new Date(m.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                      {m.text && <p>{m.text}</p>}
                      {m.file &&
                        (m.file.type.startsWith("image/") ? (
                          <a href={m.file.data} download={m.file.name}>
                            <img src={m.file.data} alt={m.file.name} className="max-h-32 rounded mt-1" />
                          </a>
                        ) : (
                          <a href={m.file.data} download={m.file.name} className="text-blue-600 underline">
                            {m.file.name}
                          </a>
                        ))}
                    </div>
                  ))}
                </div>
                <div className="flex gap-1 flex-wrap">
                  {EMOJIS.map((e) => (
                    <button key={e} className="text-lg" onClick={() => setText((t) => t + e)}>{e}</button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendChat()} placeholder="Message" maxLength={1000} />
                  <label className="cursor-pointer flex items-center px-2 border rounded">
                    <Paperclip className="w-4 h-4" />
                    <input type="file" className="hidden" onChange={onFile} />
                  </label>
                  <Button size="icon" onClick={() => sendChat()}><Send className="w-4 h-4" /></Button>
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-2 pt-1">
        <button className={`${btn} ${muted ? "bg-red-600 text-white" : "bg-gray-200 text-black"}`} onClick={toggleMic} title="Mute or unmute">
          {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>
        <button className={`${btn} ${camOff ? "bg-red-600 text-white" : "bg-gray-200 text-black"}`} onClick={toggleCam} title="Camera on or off">
          {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
        </button>
        <button className={`${btn} bg-gray-200 text-black`} onClick={switchCamera} title="Switch front or rear camera">
          <SwitchCamera className="w-5 h-5" />
        </button>
        <button className={`${btn} ${sharing ? "bg-blue-600 text-white" : "bg-gray-200 text-black"}`} onClick={startShare} title="Share screen">
          <MonitorUp className="w-5 h-5" />
        </button>
        <button className={`${btn} ${hand ? "bg-amber-500 text-white" : "bg-gray-200 text-black"}`} onClick={toggleHand} title="Raise hand">
          <Hand className="w-5 h-5" />
        </button>
        <button className={`${btn} ${panel === "people" ? "bg-gray-400" : "bg-gray-200"} text-black`} onClick={() => setPanel(panel === "people" ? null : "people")} title="Participants">
          <Users className="w-5 h-5" />
        </button>
        <button className={`${btn} ${panel === "chat" ? "bg-gray-400" : "bg-gray-200"} text-black`} onClick={() => setPanel(panel === "chat" ? null : "chat")} title="Chat">
          <MessageSquare className="w-5 h-5" />
        </button>
        <button className={`${btn} bg-red-600 text-white`} onClick={leaveCall} title="Leave call">
          <PhoneOff className="w-5 h-5" />
        </button>
      </div>
    </main>
  );
}