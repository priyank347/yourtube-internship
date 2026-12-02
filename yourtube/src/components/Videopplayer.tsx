"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/router";
import {
  Play,
  Pause,
  Volume1,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  PictureInPicture2,
  RotateCcw,
  RotateCw,
  Captions,
  RectangleHorizontal,
} from "lucide-react";

const SPEEDS = [0.5, 1, 1.25, 1.5, 2];
const COMPLETE_PERCENT = 90; // itna dekhne par video "completed"

const fmt = (s: number) => {
  if (!isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? h + ":" : ""}${mm}:${String(sec).padStart(2, "0")}`;
};

export default function VideoPlayer({
  video,
  nextVideo,
  theater,
  onTheaterChange,
  uid,
}: any) {

  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  const vref = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<any>(null);

  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showSpeed, setShowSpeed] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [quality, setQuality] = useState("");
  const [hasSubs, setHasSubs] = useState(false);
  const [subsOn, setSubsOn] = useState(false);
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [completed, setCompleted] = useState(false);

  const filePath = String(video?.filepath || "").replace(/\\/g, "/");
  const src = `${process.env.BACKEND_URL}/${filePath}${
    video?.premium && uid ? `?uid=${uid}` : ""
  }`;
  const storeKey = `yt-progress-${video?._id}`;

  // ---------- helpers ----------
  const toggle = useCallback(() => {
    const v = vref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }, []);

  const seekBy = useCallback((d: number) => {
    const v = vref.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + d));
  }, []);

  const changeVolume = useCallback((val: number) => {
    const v = vref.current;
    if (!v) return;
    const n = Math.max(0, Math.min(1, val));
    v.volume = n;
    v.muted = n === 0;
    setVolume(n);
    setMuted(n === 0);
  }, []);

  const toggleMute = useCallback(() => {
    const v = vref.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else wrapRef.current?.requestFullscreen?.();
  }, []);

  const togglePiP = useCallback(async () => {
    const v: any = vref.current;
    if (!v) return;
    try {
      if ((document as any).pictureInPictureElement) {
        await (document as any).exitPictureInPicture();
      } else if ((document as any).pictureInPictureEnabled) {
        await v.requestPictureInPicture();
      }
    } catch {}
  }, []);

  const toggleSubs = useCallback(() => {
    const v = vref.current;
    if (!v || v.textTracks.length === 0) return;
    const on = v.textTracks[0].mode !== "showing";
    for (let i = 0; i < v.textTracks.length; i++) {
      v.textTracks[i].mode = on ? "showing" : "hidden";
    }
    setSubsOn(on);
  }, []);

  const changeSpeed = useCallback((s: number) => {
    const v = vref.current;
    if (!v) return;
    v.playbackRate = s;
    setSpeed(s);
    setShowSpeed(false);
  }, []);

  const goNext = useCallback(() => {
    if (nextVideo) router.push(`/watch/${nextVideo._id}`);
  }, [nextVideo, router]);

  // controls auto-hide
  const wake = () => {
    setShowControls(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (vref.current && !vref.current.paused) {
        setShowControls(false);
        setShowSpeed(false);
      }
    }, 3000);
  };

  // ---------- video change: reset ----------
  useEffect(() => {
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
    setBuffered(0);
    setWaiting(true);
    setCountdown(null);
    setCompleted(false);
    setSubsOn(false);
    setSpeed(1);
  }, [video?._id]);

  // ---------- keyboard shortcuts ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        el &&
        (el.tagName === "INPUT" && (el as HTMLInputElement).type !== "range"
          ? true
          : el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)
      )
        return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const v = vref.current;
      if (!v) return;
      let handled = true;
      if (k === " " || k === "k") toggle();
      else if (e.key === "ArrowRight") seekBy(e.shiftKey ? 30 : 10);
      else if (e.key === "ArrowLeft") seekBy(e.shiftKey ? -30 : -10);
      else if (e.key === "ArrowUp") changeVolume(v.volume + 0.05);
      else if (e.key === "ArrowDown") changeVolume(v.volume - 0.05);
      else if (k === "m") toggleMute();
      else if (k === "f") toggleFullscreen();
      else if (k === "t") onTheaterChange?.(!theater);
      else if (k === "p") togglePiP();
      else if (k === "c") toggleSubs();
      else if (k === "n") goNext();
      else if (e.key === ">" || e.key === ".") {
        const i = SPEEDS.indexOf(v.playbackRate);
        changeSpeed(SPEEDS[Math.min(SPEEDS.length - 1, i + 1)]);
      } else if (e.key === "<" || e.key === ",") {
        const i = SPEEDS.indexOf(v.playbackRate);
        changeSpeed(SPEEDS[Math.max(0, i - 1)]);
      } else handled = false;
      if (handled) {
        e.preventDefault();
        wake();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [theater, toggle, seekBy, changeVolume, toggleMute, toggleFullscreen, togglePiP, toggleSubs, goNext, changeSpeed, onTheaterChange]);

  // fullscreen state
  useEffect(() => {
    const f = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  // ---------- save progress har 5 sec ----------
  useEffect(() => {
    const id = setInterval(() => {
      const v = vref.current;
      if (!v || !v.duration || v.paused) return;
      try {
        localStorage.setItem(
          storeKey,
          JSON.stringify({
            t: v.currentTime,
            done: v.currentTime / v.duration >= COMPLETE_PERCENT / 100,
          })
        );
      } catch {}
    }, 5000);
    return () => clearInterval(id);
  }, [storeKey]);

  // autoplay countdown
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      goNext();
      return;
    }
    const id = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(id);
  }, [countdown, goNext]);

  // ---------- video events ----------
  const onLoadedMeta = () => {
    const v = vref.current!;
    setDuration(v.duration);
    setQuality(v.videoWidth ? `${v.videoHeight}p` : "");
    setHasSubs(v.textTracks.length > 0);
    // resume
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) || "null");
      if (saved?.done) setCompleted(true);
      if (saved?.t && saved.t > 3 && saved.t < v.duration - 5) {
        v.currentTime = saved.t;
      }
    } catch {}
    setWaiting(false);
  };

  const onTimeUpdate = () => {
    const v = vref.current!;
    setCurrent(v.currentTime);
    if (v.buffered.length) {
      setBuffered(v.buffered.end(v.buffered.length - 1));
    }
    if (v.duration && v.currentTime / v.duration >= COMPLETE_PERCENT / 100) {
      setCompleted(true);
    }
  };

  const onPlay = () => {
    setPlaying(true);
    // ek time par sirf ek video chale
    document.querySelectorAll("video").forEach((el) => {
      if (el !== vref.current) (el as HTMLVideoElement).pause();
    });
    wake();
  };

  const onEnded = () => {
    setPlaying(false);
    setShowControls(true);
    try {
      localStorage.setItem(storeKey, JSON.stringify({ t: 0, done: true }));
    } catch {}
    setCompleted(true);
    if (nextVideo) setCountdown(5);
  };

  const onProgressMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(r.width, e.clientX - r.left));
    setHover({ x, t: (x / r.width) * duration });
  };

  const pct = duration ? (current / duration) * 100 : 0;
  const bufPct = duration ? (buffered / duration) * 100 : 0;
  const VolIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const btn = "p-1.5 sm:p-2 rounded hover:bg-white/20 text-white shrink-0";

  return (
    <div
      ref={wrapRef}
      className={`relative bg-black rounded-lg overflow-hidden select-none ${
        fullscreen ? "w-screen h-screen rounded-none" : "aspect-video w-full"
      }`}
      onMouseMove={wake}
      onTouchStart={wake}
      onMouseLeave={() => playing && setShowControls(false)}
    >
      <video
        ref={vref}
        key={video?._id}
        src={src}
        className="w-full h-full object-contain"
        onClick={toggle}
        onDoubleClick={toggleFullscreen}
        onLoadedMetadata={onLoadedMeta}
        onTimeUpdate={onTimeUpdate}
        onPlay={onPlay}
        onPause={() => {
          setPlaying(false);
          setShowControls(true);
        }}
        onWaiting={() => setWaiting(true)}
        onCanPlay={() => setWaiting(false)}
        onPlaying={() => setWaiting(false)}
        onEnded={onEnded}
        onError={() => setWaiting(false)}
        playsInline
      />

      {/* loading / buffering */}
      {waiting && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-10 h-10 border-4 border-white/30 border-t-white rounded-full animate-spin" />
        </div>
      )}

      {/* center play button when paused */}
      {!playing && !waiting && countdown === null && (
        <button
          onClick={toggle}
          className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/60 flex items-center justify-center text-white"
          aria-label="Play"
        >
          <Play className="w-8 h-8" />
        </button>
      )}

      {completed && !playing && countdown === null && (
        <span className="absolute top-2 left-2 text-xs bg-green-600 text-white px-2 py-0.5 rounded">
          Completed
        </span>
      )}

      {/* autoplay next countdown */}
      {countdown !== null && nextVideo && (
        <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-white gap-3 p-4 text-center">
          <p className="text-sm opacity-80">Up next</p>
          <p className="font-medium line-clamp-2">{nextVideo.videotitle}</p>
          <p className="text-3xl font-semibold">{countdown}</p>
          <div className="flex gap-2">
            <button
              className="px-4 py-2 rounded bg-white text-black text-sm"
              onClick={goNext}
            >
              Play now
            </button>
            <button
              className="px-4 py-2 rounded bg-white/20 text-sm"
              onClick={() => setCountdown(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* controls */}
      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent pt-8 px-2 sm:px-3 pb-2 transition-opacity duration-300 ${
          showControls || !playing ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {/* progress */}
        <div
          className="relative h-5 flex items-center group"
          onMouseMove={onProgressMove}
          onMouseLeave={() => setHover(null)}
        >
          <div className="absolute inset-x-0 h-1 bg-white/30 rounded">
            <div className="absolute h-1 bg-white/50 rounded" style={{ width: `${bufPct}%` }} />
            <div className="absolute h-1 bg-red-600 rounded" style={{ width: `${pct}%` }} />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={current}
            onChange={(e) => {
              const v = vref.current;
              if (v) v.currentTime = Number(e.target.value);
            }}
            className="relative w-full h-5 opacity-0 cursor-pointer"
            aria-label="Seek"
          />
          {hover && (
            <div
              className="absolute -top-7 -translate-x-1/2 bg-black/90 text-white text-xs px-2 py-0.5 rounded pointer-events-none"
              style={{ left: hover.x }}
            >
              {fmt(hover.t)}
            </div>
          )}
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 text-white flex-wrap sm:flex-nowrap">
          <button className={btn} onClick={toggle} aria-label="Play or pause">
            {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          </button>
          <button className={btn} onClick={() => seekBy(-10)} aria-label="Back 10 seconds" title="Back 10s">
            <RotateCcw className="w-5 h-5" />
          </button>
          <button className={btn} onClick={() => seekBy(10)} aria-label="Forward 10 seconds" title="Forward 10s">
            <RotateCw className="w-5 h-5" />
          </button>

          <div className="flex items-center group/vol">
            <button className={btn} onClick={toggleMute} aria-label="Mute" title="Mute (M)">
              <VolIcon className="w-5 h-5" />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => changeVolume(Number(e.target.value))}
              className="w-14 sm:w-20 accent-white"
              aria-label="Volume"
            />
          </div>

          <span className="text-xs sm:text-sm ml-1 whitespace-nowrap">
            {fmt(current)} / {fmt(duration)}
            <span className="hidden sm:inline opacity-70"> (-{fmt(duration - current)})</span>
          </span>

          <div className="flex-1" />

          {quality && (
            <span className="hidden sm:inline text-xs border border-white/50 rounded px-1.5 py-0.5 mr-1">
              {quality}
            </span>
          )}

          <div className="relative">
            <button
              className={`${btn} text-xs sm:text-sm font-medium`}
              onClick={() => setShowSpeed(!showSpeed)}
              aria-label="Playback speed"
            >
              {speed}x
            </button>
            {showSpeed && (
              <div className="absolute bottom-10 right-0 bg-black/90 rounded p-1 text-white text-sm z-10">
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    onClick={() => changeSpeed(s)}
                    className={`block w-full text-left px-3 py-1 rounded hover:bg-white/20 ${
                      s === speed ? "font-bold" : ""
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            className={`${btn} ${!hasSubs ? "opacity-40" : subsOn ? "bg-white/30" : ""}`}
            onClick={toggleSubs}
            disabled={!hasSubs}
            title={hasSubs ? "Subtitles (C)" : "No subtitles available"}
            aria-label="Subtitles"
          >
            <Captions className="w-5 h-5" />
          </button>
          <button className={btn} onClick={togglePiP} title="Picture in picture (P)" aria-label="Picture in picture">
            <PictureInPicture2 className="w-5 h-5" />
          </button>
          <button
            className={`${btn} hidden lg:block ${theater ? "bg-white/30" : ""}`}
            onClick={() => onTheaterChange?.(!theater)}
            title="Theater mode (T)"
            aria-label="Theater mode"
          >
            <RectangleHorizontal className="w-5 h-5" />
          </button>
          <button className={btn} onClick={toggleFullscreen} title="Full screen (F)" aria-label="Full screen">
            {fullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}