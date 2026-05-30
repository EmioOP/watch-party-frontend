"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";

const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000";

const apiFetch = (path, options = {}) =>
  fetch(`${SERVER_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    }
  });

export default function Home() {
  const router = useRouter();

  const [userName, setUserName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");
  const [tab,      setTab]      = useState("create"); // "create" | "join"

  const createRoom = async () => {
    if (!userName.trim()) { setError("Enter your name first"); return; }
    setLoading(true);
    setError("");
    try {
      const res  = await apiFetch("/create-room", { method: "POST" });
      const data = await res.json();
      router.push(`/room/${data.roomId}?name=${encodeURIComponent(userName.trim())}`);
    } catch {
      setError("Could not reach server. Is it running?");
      setLoading(false);
    }
  };

  const joinRoom = async () => {
    if (!userName.trim()) { setError("Enter your name first"); return; }
    if (!roomCode.trim()) { setError("Enter a room code"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`/room/${roomCode.trim().toUpperCase()}`);
      if (!res.ok) { setError("Room not found"); setLoading(false); return; }
      router.push(`/room/${roomCode.trim().toUpperCase()}?name=${encodeURIComponent(userName.trim())}`);
    } catch {
      setError("Could not reach server. Is it running?");
      setLoading(false);
    }
  };

  return (
    <main className={styles.main}>
      <div className={styles.glow} />

      <div className={styles.card}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>🎬</span>
          <h1 className={styles.logoText}>WatchTogether</h1>
        </div>
        <p className={styles.tagline}>Watch movies in perfect sync with a friend.</p>

        <div className={styles.field}>
          <label className={styles.label}>Your name</label>
          <input
            className={styles.input}
            placeholder="e.g. Alice"
            value={userName}
            onChange={e => setUserName(e.target.value)}
            onKeyDown={e => e.key === "Enter" && (tab === "create" ? createRoom() : joinRoom())}
          />
        </div>

        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${tab === "create" ? styles.tabActive : ""}`}
            onClick={() => { setTab("create"); setError(""); }}
          >
            Create room
          </button>
          <button
            className={`${styles.tab} ${tab === "join" ? styles.tabActive : ""}`}
            onClick={() => { setTab("join"); setError(""); }}
          >
            Join room
          </button>
        </div>

        {tab === "join" && (
          <div className={styles.field}>
            <label className={styles.label}>Room code</label>
            <input
              className={`${styles.input} ${styles.inputUpper}`}
              placeholder="e.g. XK7-29A"
              value={roomCode}
              onChange={e => setRoomCode(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === "Enter" && joinRoom()}
              maxLength={7}
            />
          </div>
        )}

        {error && <p className={styles.error}>{error}</p>}

        <button
          className={styles.btn}
          onClick={tab === "create" ? createRoom : joinRoom}
          disabled={loading}
        >
          {loading ? "Loading…" : tab === "create" ? "Create Room" : "Join Room"}
        </button>

        <p className={styles.hint}>
          {tab === "create"
            ? "You'll get a room code to share with your friend."
            : "Ask your friend for their room code."}
        </p>
      </div>
    </main>
  );
}