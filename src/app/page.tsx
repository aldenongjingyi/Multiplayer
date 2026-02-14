"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { connect, send, onMessage, disconnect } from "@/lib/socket";
import { initAudio } from "@/lib/audio";
import type { ServerMessage } from "@/lib/types";
import styles from "./page.module.css";

export default function Home() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCreate = useCallback(async () => {
    setError("");
    setLoading(true);
    initAudio();

    try {
      await connect();
    } catch {
      setError("Could not connect to server. Is it running?");
      setLoading(false);
      return;
    }

    const unsub = onMessage((msg: ServerMessage) => {
      if (msg.type === "room_created") {
        unsub();
        router.push(`/lobby/${msg.roomCode}?side=${msg.playerId}`);
      } else if (msg.type === "error") {
        unsub();
        setError(msg.message);
        setLoading(false);
        disconnect();
      }
    });

    send({ type: "create_room" });
  }, [router]);

  const handleJoin = useCallback(async () => {
    const code = roomCode.trim().toUpperCase();
    if (code.length !== 4) {
      setError("Enter a 4-character room code");
      return;
    }

    setError("");
    setLoading(true);
    initAudio();

    try {
      await connect();
    } catch {
      setError("Could not connect to server. Is it running?");
      setLoading(false);
      return;
    }

    const unsub = onMessage((msg: ServerMessage) => {
      if (msg.type === "room_created") {
        unsub();
        router.push(`/lobby/${msg.roomCode}?side=${msg.playerId}`);
      } else if (msg.type === "error") {
        unsub();
        setError(msg.message);
        setLoading(false);
        disconnect();
      }
    });

    send({ type: "join_room", roomCode: code });
  }, [roomCode, router]);

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>PONG MAKAN</h1>
          <p className={styles.subtitle}>Settle where to eat — with Pong.</p>
        </div>

        <div className={styles.actions}>
          <button
            className="btn-primary"
            onClick={handleCreate}
            disabled={loading}
            style={{ width: "100%" }}
          >
            {loading ? "Connecting..." : "Create Game"}
          </button>

          <div className={styles.divider}>
            <span>or join a game</span>
          </div>

          <div className={styles.joinRow}>
            <input
              className="input-field"
              type="text"
              maxLength={4}
              placeholder="ROOM CODE"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && handleJoin()}
            />
            <button
              className="btn-secondary"
              onClick={handleJoin}
              disabled={loading}
            >
              Join
            </button>
          </div>

          {error && <p className={styles.error}>{error}</p>}
        </div>
      </div>
    </main>
  );
}
