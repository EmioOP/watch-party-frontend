"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Chat.module.css";

export default function Chat({ socket, roomId, userId, users }) {
  const [messages, setMessages] = useState([]);
  const [input,    setInput]    = useState("");
  const bottomRef  = useRef(null);
  const inputRef   = useRef(null);

  // ── Socket listeners ──────────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const onMessage = ({ userId: senderId, userName, text, timestamp }) => {
      setMessages(prev => [...prev, { senderId, userName, text, timestamp }]);
    };

    socket.on("chat-message", onMessage);
    return () => socket.off("chat-message", onMessage);
  }, [socket]);

  // ── Auto-scroll to latest message ─────────────────────────────────────
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Send message ──────────────────────────────────────────────────────
  const sendMessage = () => {
    const text = input.trim();
    if (!text) return;

    const msg = {
      roomId,
      text,
      timestamp: Date.now(),
    };

    // Optimistically add own message
    const userName = users.find(u => u.id === userId)?.name ?? "You";
    setMessages(prev => [...prev, { senderId: userId, userName, text, timestamp: msg.timestamp }]);

    socket?.emit("chat-message", msg);
    setInput("");
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const fmt = (ts) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <span className={styles.label}>Chat</span>
        <span className={styles.count}>{messages.length}</span>
      </div>

      <div className={styles.messages}>
        {messages.length === 0 ? (
          <p className={styles.empty}>No messages yet. Say hi! 👋</p>
        ) : (
          messages.map((msg, i) => {
            const isOwn = msg.senderId === userId;
            return (
              <div key={i} className={`${styles.row} ${isOwn ? styles.rowOwn : ""}`}>
                {!isOwn && (
                  <div className={styles.avatar}>{msg.userName[0].toUpperCase()}</div>
                )}
                <div className={styles.bubble}>
                  {!isOwn && <span className={styles.name}>{msg.userName}</span>}
                  <p className={styles.text}>{msg.text}</p>
                  <span className={styles.time}>{fmt(msg.timestamp)}</span>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className={styles.inputRow}>
        <input
          ref={inputRef}
          className={styles.input}
          placeholder="Type a message…"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={500}
        />
        <button
          className={styles.sendBtn}
          onClick={sendMessage}
          disabled={!input.trim()}
        >
          ↑
        </button>
      </div>
    </div>
  );
}