"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./VoiceChat.module.css";

const ICE_SERVERS = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export default function VoiceChat({ socket, roomId, users, userId }) {
  const [active, setActive] = useState(false);
  const [muted,  setMuted]  = useState(false);
  const [status, setStatus] = useState("idle");

  const pcRef       = useRef(null);
  const localStream = useRef(null);
  const remoteAudio = useRef(null);

  useEffect(() => () => stopVoice(), []);

  useEffect(() => {
    if (!socket) return;

    const onOffer = async ({ offer, from }) => {
      if (!localStream.current) return;
      const pc = createPeerConnection(from);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit("webrtc-answer", { roomId, answer, to: from });
    };

    const onAnswer = async ({ answer }) => {
      await pcRef.current?.setRemoteDescription(new RTCSessionDescription(answer));
    };

    const onIce = async ({ candidate }) => {
      try { await pcRef.current?.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
    };

    socket.on("webrtc-offer",  onOffer);
    socket.on("webrtc-answer", onAnswer);
    socket.on("webrtc-ice",    onIce);

    return () => {
      socket.off("webrtc-offer",  onOffer);
      socket.off("webrtc-answer", onAnswer);
      socket.off("webrtc-ice",    onIce);
    };
  }, [socket, roomId]);

  useEffect(() => {
    if (!active || !localStream.current) return;
    if (users.length === 2) startCall();
  }, [users.length]);

  const createPeerConnection = (remoteId) => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    localStream.current.getTracks().forEach(track =>
      pc.addTrack(track, localStream.current)
    );

    pc.onicecandidate = ({ candidate }) => {
      if (candidate && remoteId)
        socket.emit("webrtc-ice", { roomId, candidate, to: remoteId });
    };

    pc.ontrack = ({ streams }) => {
      if (remoteAudio.current) remoteAudio.current.srcObject = streams[0];
      setStatus("connected");
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "disconnected" || pc.connectionState === "failed")
        setStatus("idle");
    };

    return pc;
  };

  const startCall = async () => {
    const otherUser = users.find(u => u.id !== userId);
    if (!otherUser) return;
    setStatus("connecting");
    const pc = createPeerConnection(otherUser.id);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit("webrtc-offer", { roomId, offer });
  };

  const toggleVoice = async () => {
    if (active) {
      stopVoice();
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStream.current = stream;
        setActive(true);
        setStatus("connecting");
        if (users.length === 2) await startCall();
      } catch {
        alert("Could not access microphone.");
      }
    }
  };

  const stopVoice = () => {
    localStream.current?.getTracks().forEach(t => t.stop());
    pcRef.current?.close();
    localStream.current = null;
    pcRef.current = null;
    setActive(false);
    setStatus("idle");
  };

  const toggleMute = () => {
    if (!localStream.current) return;
    const enabled = !muted;
    localStream.current.getAudioTracks().forEach(t => (t.enabled = !enabled));
    setMuted(enabled);
  };

  const statusLabel = { idle: "Off", connecting: "Connecting…", connected: "Live" };
  const statusColor = { idle: styles.off, connecting: styles.connecting, connected: styles.live };

  return (
    <div className={styles.wrap}>
      <audio ref={remoteAudio} autoPlay playsInline style={{ display: "none" }} />
      <div className={styles.inner}>
        <span className={styles.label}>Voice</span>
        <span className={`${styles.status} ${statusColor[status]}`}>
          {active && status === "connected" && <span className={styles.dot} />}
          {statusLabel[status]}
        </span>
      </div>
      <div className={styles.btns}>
        <button className={`${styles.btn} ${active ? styles.btnActive : ""}`} onClick={toggleVoice}>
          {active ? "🎙 End" : "🎙 Start"}
        </button>
        {active && (
          <button className={`${styles.btn} ${muted ? styles.btnMuted : ""}`} onClick={toggleMute}>
            {muted ? "🔇 Muted" : "🔊 Mute"}
          </button>
        )}
      </div>
    </div>
  );
}