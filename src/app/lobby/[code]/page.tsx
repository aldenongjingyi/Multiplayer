"use client";

import { useEffect, useState, useCallback, use } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { onMessage, send, isConnected } from "@/lib/socket";
import { playCountdown, playGo, initAudio } from "@/lib/audio";
import type { PlayerSide, SelectionMode, Restaurant, ServerMessage } from "@/lib/types";
import RestaurantPicker from "@/components/RestaurantPicker";
import DraftPicker from "@/components/DraftPicker";
import styles from "./page.module.css";

type LobbyPhase =
  | "waiting"
  | "mode-select"
  | "selecting"
  | "drafting"
  | "ready"
  | "countdown";

export default function LobbyPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const searchParams = useSearchParams();
  const router = useRouter();
  const mySide = (searchParams.get("side") as PlayerSide) || "left";

  const [lobbyPhase, setLobbyPhase] = useState<LobbyPhase>(
    mySide === "right" ? "waiting" : "waiting"
  );
  const [opponentJoined, setOpponentJoined] = useState(mySide === "right");
  const [myReady, setMyReady] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [disconnected, setDisconnected] = useState(false);

  // Selection state
  const [selectionMode, setSelectionMode] = useState<SelectionMode | null>(null);
  const [restaurantList, setRestaurantList] = useState<Restaurant[]>([]);
  const [myLocked, setMyLocked] = useState(false);
  const [opponentLocked, setOpponentLocked] = useState(false);

  // Draft state
  const [draftPool, setDraftPool] = useState<Restaurant[]>([]);
  const [draftBanned, setDraftBanned] = useState<number[]>([]);
  const [draftPicks, setDraftPicks] = useState<{ left?: number; right?: number }>({});
  const [draftTurn, setDraftTurn] = useState<{
    action: "ban" | "pick";
    side: PlayerSide;
  } | null>(null);

  useEffect(() => {
    if (!isConnected()) {
      router.push("/");
      return;
    }

    const unsub = onMessage((msg: ServerMessage) => {
      switch (msg.type) {
        case "player_joined":
          setOpponentJoined(true);
          setDisconnected(false);
          // Transition to mode-select when both players are in
          if (mySide === "left") {
            setLobbyPhase("mode-select");
          } else {
            // Right player waits for mode selection
            setLobbyPhase("mode-select");
          }
          break;

        case "mode_selected":
          setSelectionMode(msg.mode);
          setLobbyPhase(msg.mode === "basic" ? "selecting" : "drafting");
          break;

        case "restaurant_list":
          setRestaurantList(msg.restaurants);
          break;

        case "restaurant_locked":
          if (msg.side === mySide) {
            setMyLocked(true);
          } else {
            setOpponentLocked(true);
          }
          // Check if both locked → ready phase
          break;

        case "draft_pool":
          setDraftPool(msg.restaurants);
          break;

        case "draft_turn":
          setDraftTurn({ action: msg.action, side: msg.side });
          break;

        case "draft_update":
          if (msg.action === "ban") {
            setDraftBanned((prev) => [...prev, msg.restaurantId]);
          } else {
            setDraftPicks((prev) => ({ ...prev, [msg.side]: msg.restaurantId }));
          }
          break;

        case "stakes_reveal":
          // Stakes are revealed right before countdown, we'll pass them to game page
          break;

        case "countdown":
          setLobbyPhase("countdown");
          setCountdown(msg.seconds);
          if (msg.seconds > 0) {
            playCountdown();
          } else {
            playGo();
          }
          break;

        case "game_state":
          unsub();
          router.push(`/game/${code}?side=${mySide}`);
          break;

        case "opponent_disconnected":
          setOpponentJoined(false);
          setDisconnected(true);
          // Reset to waiting
          setLobbyPhase("waiting");
          setSelectionMode(null);
          setMyLocked(false);
          setOpponentLocked(false);
          setDraftPool([]);
          setDraftBanned([]);
          setDraftPicks({});
          setDraftTurn(null);
          setMyReady(false);
          break;
      }
    });

    return unsub;
  }, [code, mySide, router]);

  // Transition to ready phase when both locked in basic mode
  useEffect(() => {
    if (selectionMode === "basic" && myLocked && opponentLocked) {
      setLobbyPhase("ready");
    }
  }, [selectionMode, myLocked, opponentLocked]);

  // Transition to ready phase when draft is complete
  useEffect(() => {
    if (
      selectionMode === "draft" &&
      draftPicks.left !== undefined &&
      draftPicks.right !== undefined
    ) {
      setDraftTurn(null);
      setLobbyPhase("ready");
    }
  }, [selectionMode, draftPicks]);

  const handleModeSelect = useCallback((mode: SelectionMode) => {
    initAudio();
    send({ type: "select_mode", mode });
  }, []);

  const handleRestaurantConfirm = useCallback((restaurantId: number) => {
    send({ type: "select_restaurant", restaurantId });
  }, []);

  const handleDraftAction = useCallback((restaurantId: number) => {
    send({ type: "draft_action", restaurantId });
  }, []);

  const handleReady = useCallback(() => {
    initAudio();
    send({ type: "player_ready" });
    setMyReady(true);
  }, []);

  const handleAddBot = useCallback(() => {
    send({ type: "add_bot" });
  }, []);

  const handleCopyCode = useCallback(() => {
    navigator.clipboard.writeText(code);
  }, [code]);

  // Countdown screen
  if (lobbyPhase === "countdown" && countdown !== null) {
    return (
      <main className={styles.main}>
        <div className={styles.countdownContainer}>
          <span className={styles.countdownNumber}>
            {countdown === 0 ? "GO!" : countdown}
          </span>
        </div>
      </main>
    );
  }

  // Selecting screen (basic mode)
  if (lobbyPhase === "selecting") {
    return (
      <main className={styles.main}>
        <div className={styles.container}>
          <RestaurantPicker
            restaurants={restaurantList}
            onConfirm={handleRestaurantConfirm}
            locked={myLocked}
          />
        </div>
      </main>
    );
  }

  // Drafting screen
  if (lobbyPhase === "drafting") {
    return (
      <main className={styles.main}>
        <div className={styles.container}>
          <DraftPicker
            pool={draftPool}
            bannedIds={draftBanned}
            picks={draftPicks}
            currentTurn={draftTurn}
            mySide={mySide}
            onAction={handleDraftAction}
          />
        </div>
      </main>
    );
  }

  // Ready screen (both have selected, waiting for ready)
  if (lobbyPhase === "ready") {
    return (
      <main className={styles.main}>
        <div className={styles.container}>
          <h2 className={styles.heading}>Restaurants Locked</h2>
          <p className={styles.readySubtext}>Both players have made their picks.</p>

          {!myReady ? (
            <button
              className="btn-primary"
              onClick={handleReady}
              style={{ width: "100%" }}
            >
              Ready
            </button>
          ) : (
            <p className={styles.waitingMsg}>Waiting for opponent to ready up...</p>
          )}
        </div>
      </main>
    );
  }

  // Mode select screen
  if (lobbyPhase === "mode-select" && opponentJoined) {
    const isCreator = mySide === "left";
    return (
      <main className={styles.main}>
        <div className={styles.container}>
          <h2 className={styles.heading}>Choose Mode</h2>
          {isCreator ? (
            <div className={styles.modeButtons}>
              <button
                className={styles.modeCard}
                onClick={() => handleModeSelect("basic")}
              >
                <span className={styles.modeIcon}>&#x1f4cb;</span>
                <span className={styles.modeName}>Basic</span>
                <span className={styles.modeDesc}>Pick from the full restaurant list</span>
              </button>
              <button
                className={styles.modeCard}
                onClick={() => handleModeSelect("draft")}
              >
                <span className={styles.modeIcon}>&#x1f3b2;</span>
                <span className={styles.modeName}>Draft</span>
                <span className={styles.modeDesc}>6 random restaurants, ban then pick</span>
              </button>
            </div>
          ) : (
            <p className={styles.waitingMsg}>Waiting for host to choose mode...</p>
          )}
        </div>
      </main>
    );
  }

  // Default: waiting for opponent
  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <h2 className={styles.heading}>Game Lobby</h2>

        <div className={styles.codeBlock}>
          <span className={styles.codeLabel}>Room Code</span>
          <button className={styles.code} onClick={handleCopyCode} title="Click to copy">
            {code}
          </button>
          <span className={styles.codeHint}>Share this with your opponent</span>
        </div>

        <div className={styles.players}>
          <div className={`${styles.slot} ${styles.slotFilled}`}>
            <span className={styles.slotSide}>Left Paddle</span>
            <span className={styles.slotStatus}>
              {mySide === "left" ? "You" : opponentJoined ? "Joined" : "Waiting..."}
            </span>
          </div>
          <div className={`${styles.slot} ${opponentJoined ? styles.slotFilled : ""}`}>
            <span className={styles.slotSide}>Right Paddle</span>
            <span className={styles.slotStatus}>
              {mySide === "right" ? "You" : opponentJoined ? "Joined" : "Waiting..."}
            </span>
          </div>
        </div>

        {disconnected && (
          <p className={styles.disconnectMsg}>Opponent disconnected. Waiting for a new player...</p>
        )}

        {!opponentJoined && mySide === "left" && (
          <button
            className="btn-secondary"
            onClick={handleAddBot}
            style={{ width: "100%" }}
          >
            Play vs Bot
          </button>
        )}
      </div>
    </main>
  );
}
