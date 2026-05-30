"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import styles from "./VideoPlayer.module.css";

const SYNC_THRESHOLD = 1.5;
const SERVER_URL     = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000";

export default function VideoPlayer({ socket, roomId, playerState, initialVideoUrl }) {
  const videoRef   = useRef(null);
  const fileRef    = useRef(null);
  const fromRemote = useRef(false);

  const [videoSrc,     setVideoSrc]     = useState(null);
  const [playing,      setPlaying]      = useState(false);
  const [currentTime,  setCurrentTime]  = useState(0);
  const [duration,     setDuration]     = useState(0);
  const [volume,       setVolume]       = useState(1);
  const [muted,        setMuted]        = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [loading,      setLoading]      = useState(false);
  const hideTimer = useRef(null);

  // ── Load video by setting src directly (production — no ngrok needed) ──
  const loadVideoFromUrl = useCallback((url) => {
    setVideoSrc(url);
  }, []);

  // ── Load initialVideoUrl on mount (second user joining mid-session) ────
  useEffect(() => {
    if (initialVideoUrl) loadVideoFromUrl(initialVideoUrl);
  }, [initialVideoUrl, loadVideoFromUrl]);

  // ── Sync player to server state once video is ready ────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoSrc || !playerState) return;
    video.currentTime = playerState.currentTime;
    if (playerState.isPlaying) video.play().catch(() => {});
  }, [videoSrc]);

  // ── File upload handler ─────────────────────────────────────────────────
  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Show video instantly via local blob (uploader sees it immediately)
    const localUrl = URL.createObjectURL(file);
    setVideoSrc(localUrl);

    // Upload in background — get shareable URL for the other user
    const formData = new FormData();
    formData.append("video", file);

    try {
      setLoading(true);
      const res = await fetch(`${SERVER_URL}/upload`, {
        method: "POST",
        body:   formData,
        // No Content-Type header — browser sets it with boundary for FormData
      });

      if (!res.ok) throw new Error("Upload failed");

      const { url, filename } = await res.json();
      console.log("[upload] server url:", url);

      // Broadcast to the other user (include filename for server-side deletion tracking)
      socket?.emit("video-selected", { roomId, url, filename });
    } catch (err) {
      console.error("[upload] error:", err);
    } finally {
      setLoading(false);
    }
  };

  // ── Socket listeners ────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const onPlay = ({ currentTime }) => {
      const video = videoRef.current;
      if (!video) return;
      fromRemote.current = true;
      if (Math.abs(video.currentTime - currentTime) > SYNC_THRESHOLD)
        video.currentTime = currentTime;
      video.play().catch(() => {});
    };

    const onPause = ({ currentTime }) => {
      const video = videoRef.current;
      if (!video) return;
      fromRemote.current = true;
      video.pause();
      if (Math.abs(video.currentTime - currentTime) > SYNC_THRESHOLD)
        video.currentTime = currentTime;
    };

    const onSeek = ({ currentTime }) => {
      const video = videoRef.current;
      if (!video) return;
      fromRemote.current = true;
      video.currentTime = currentTime;
    };

    // Other user uploaded a video — load it directly from server URL
    const onVideoSelected = ({ url }) => {
      loadVideoFromUrl(url);
    };

    socket.on("play",           onPlay);
    socket.on("pause",          onPause);
    socket.on("seek",           onSeek);
    socket.on("video-selected", onVideoSelected);

    return () => {
      socket.off("play",           onPlay);
      socket.off("pause",          onPause);
      socket.off("seek",           onSeek);
      socket.off("video-selected", onVideoSelected);
    };
  }, [socket, loadVideoFromUrl]);

  // ── Player event handlers ───────────────────────────────────────────────
  const handlePlay = () => {
    setPlaying(true);
    if (fromRemote.current) { fromRemote.current = false; return; }
    socket?.emit("play", { roomId, currentTime: videoRef.current.currentTime });
  };

  const handlePause = () => {
    setPlaying(false);
    if (fromRemote.current) { fromRemote.current = false; return; }
    socket?.emit("pause", { roomId, currentTime: videoRef.current.currentTime });
  };

  const handleSeeked = () => {
    if (fromRemote.current) { fromRemote.current = false; return; }
    socket?.emit("seek", { roomId, currentTime: videoRef.current.currentTime });
  };

  // Both users finishing triggers server-side deletion
  const handleEnded = () => {
    socket?.emit("video-ended", { roomId });
  };

  const handleTimeUpdate     = () => setCurrentTime(videoRef.current?.currentTime ?? 0);
  const handleLoadedMetadata = () => setDuration(videoRef.current?.duration ?? 0);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video || !videoSrc) return;
    video.paused ? video.play() : video.pause();
  };

  const handleSeekBar  = (e) => {
    if (videoRef.current) videoRef.current.currentTime = Number(e.target.value);
  };
  const handleVolumeBar = (e) => {
    const v = Number(e.target.value);
    setVolume(v);
    if (videoRef.current) videoRef.current.volume = v;
  };
  const toggleMute = () => setMuted(m => {
    if (videoRef.current) videoRef.current.muted = !m;
    return !m;
  });
  const toggleFullscreen = () => {
    const el = videoRef.current?.parentElement;
    if (!el) return;
    document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen();
  };
  const handleMouseMove = () => {
    setShowControls(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShowControls(false), 3000);
  };
  const fmt = (s) => {
    if (!s || isNaN(s)) return "0:00";
    return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  };

  return (
    <div className={styles.wrapper}>
      {!videoSrc ? (
        <div className={styles.uploadArea} onClick={() => fileRef.current?.click()}>
          {loading ? (
            <>
              <div className={styles.uploadIcon}>⏳</div>
              <p className={styles.uploadTitle}>Uploading video…</p>
            </>
          ) : (
            <>
              <div className={styles.uploadIcon}>🎞</div>
              <p className={styles.uploadTitle}>Drop your movie here</p>
              <p className={styles.uploadSub}>or click to browse — MP4, MKV, WebM</p>
            </>
          )}
          <input
            ref={fileRef} type="file" accept="video/*"
            style={{ display: "none" }} onChange={handleFileChange}
          />
        </div>
      ) : (
        <div
          className={`${styles.player} ${showControls ? "" : styles.hideCursor}`}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setShowControls(false)}
        >
          <video
            ref={videoRef}
            src={videoSrc}
            className={styles.video}
            onPlay={handlePlay}
            onPause={handlePause}
            onSeeked={handleSeeked}
            onEnded={handleEnded}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onClick={togglePlay}
          />
          <div className={`${styles.controls} ${showControls ? styles.controlsVisible : ""}`}>
            <div className={styles.progressWrap}>
              <input
                type="range" className={styles.progress}
                min={0} max={duration || 0} step={0.1} value={currentTime}
                onChange={handleSeekBar}
              />
            </div>
            <div className={styles.controlsRow}>
              <div className={styles.left}>
                <button className={styles.iconBtn} onClick={togglePlay}>
                  {playing ? "⏸" : "▶"}
                </button>
                <button className={styles.iconBtn} onClick={toggleMute}>
                  {muted || volume === 0 ? "🔇" : "🔊"}
                </button>
                <input
                  type="range" className={styles.volume}
                  min={0} max={1} step={0.05} value={muted ? 0 : volume}
                  onChange={handleVolumeBar}
                />
                <span className={styles.time}>{fmt(currentTime)} / {fmt(duration)}</span>
              </div>
              <div className={styles.right}>
                <button className={styles.iconBtn} onClick={toggleFullscreen}>⛶</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}