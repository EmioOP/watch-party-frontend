"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { getSocket } from "@/lib/socket";
import VideoPlayer from "@/components/VideoPlayer";
import VoiceChat from "@/components/VoiceChat";
import styles from "./page.module.css";
import Chat from "@/components/Chat";

export default function RoomPage() {
  const { id } = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const userName = searchParams.get("name") ?? "Guest";

  const socket = useRef(null);

  const [connected, setConnected] = useState(false);
  const [videoUrl, setVideoUrl] = useState(null);
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState(null);
  const [playerState, setPlayerState] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // ── Connect socket on mount ──────────────────────────────────────────────
  useEffect(() => {
    const s = getSocket();
    socket.current = s;

    s.connect();

    s.on("connect", () => {
      s.emit("join-room", { roomId: id, userName });
    });

    s.on("joined", ({ userId, playerState, users, videoUrl }) => {
      setUserId(userId);
      setPlayerState(playerState);
      setUsers(users);
      setConnected(true);
      if (videoUrl) setVideoUrl(videoUrl);
    });

    s.on("user-joined", ({ users }) => setUsers(users));
    s.on("user-left", ({ users }) => setUsers(users));

    // Server deleted the video after everyone finished watching
    s.on("video-expired", () => setVideoUrl(null));

    s.on("error", ({ message }) => {
      setError(message);
      s.disconnect();
    });

    s.on("disconnect", () => setConnected(false));

    return () => {
      s.off("connect");
      s.off("joined");
      s.off("user-joined");
      s.off("user-left");
      s.off("video-expired");
      s.off("error");
      s.off("disconnect");
      s.disconnect();
    };
  }, [id, userName]);

  const copyCode = () => {
    navigator.clipboard.writeText(id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const leaveRoom = () => {
    socket.current?.disconnect();
    router.push("/");
  };

  if (error) {
    return (
      <div className={styles.centered}>
        <p className={styles.errorMsg}>⚠️ {error}</p>
        <button className={styles.backBtn} onClick={() => router.push("/")}>← Back</button>
      </div>
    );
  }

  if (!connected) {
    return (
      <div className={styles.centered}>
        <div className={styles.spinner} />
        <p className={styles.loadingMsg}>Connecting to room…</p>
      </div>
    );
  }

  const otherUser = users.find(u => u.id !== userId);

  return (
    <div className={styles.page}>
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.brandMark}>🎬</span>
          <span className={styles.brand}>WatchTogether</span>
        </div>

        <div className={styles.headerCenter}>
          <span className={styles.roomLabel}>Room</span>
          <code className={styles.roomCode}>{id}</code>
          <button className={styles.copyBtn} onClick={copyCode}>
            {copied ? "✓ Copied" : "Copy"}
          </button>
        </div>

        <div className={styles.headerRight}>
          <button className={styles.leaveBtn} onClick={leaveRoom}>Leave</button>
        </div>
      </header>

      {/* ── Main layout ─────────────────────────────────────────────────── */}
      <div className={styles.layout}>
        <div className={styles.playerCol}>
          <VideoPlayer
            socket={socket.current}
            roomId={id}
            playerState={playerState}
            initialVideoUrl={videoUrl}
          />
        </div>

        <aside className={styles.sidebar}>
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Who's here</h3>
            <div className={styles.userList}>
              {users.map(u => (
                <div key={u.id} className={styles.userRow}>
                  <div className={styles.avatar}>{u.name[0].toUpperCase()}</div>
                  <span className={styles.userName}>
                    {u.name}
                    {u.id === userId && <span className={styles.youBadge}> you</span>}
                  </span>
                  <span className={styles.onlineDot} />
                </div>
              ))}

              {users.length < 2 && (
                <div className={styles.waiting}>
                  <div className={styles.waitingDots}>
                    <span /><span /><span />
                  </div>
                  <p>Waiting for friend…</p>
                  <p className={styles.waitingHint}>Share the room code above</p>
                </div>
              )}
            </div>
          </div>

          <VoiceChat
            socket={socket.current}
            roomId={id}
            users={users}
            userId={userId}
          />
          <Chat
            socket={socket.current}
            roomId={id}
            userId={userId}
            users={users}
          />
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Sync</h3>
            <div className={`${styles.syncStatus} ${otherUser ? styles.syncOk : styles.syncWaiting}`}>
              {otherUser
                ? `✓ Synced with ${otherUser.name}`
                : "Waiting for second viewer"}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}