"use client";

import { useState } from "react";
import type { Restaurant, PlayerSide } from "@/lib/types";
import styles from "./DraftPicker.module.css";

interface DraftPickerProps {
  pool: Restaurant[];
  bannedIds: number[];
  picks: { left?: number; right?: number };
  currentTurn: { action: "ban" | "pick"; side: PlayerSide } | null;
  mySide: PlayerSide;
  onAction: (restaurantId: number) => void;
}

export default function DraftPicker({
  pool,
  bannedIds,
  picks,
  currentTurn,
  mySide,
  onAction,
}: DraftPickerProps) {
  const [imgErrors, setImgErrors] = useState<Set<number>>(new Set());
  const isMyTurn = currentTurn?.side === mySide;
  const bannedSet = new Set(bannedIds);
  const pickedSet = new Set(
    [picks.left, picks.right].filter((id): id is number => id !== undefined)
  );

  const handleImgError = (id: number) => {
    setImgErrors((prev) => new Set(prev).add(id));
  };

  const getCardState = (r: Restaurant): "banned" | "picked-left" | "picked-right" | "available" => {
    if (bannedSet.has(r.id)) return "banned";
    if (picks.left === r.id) return "picked-left";
    if (picks.right === r.id) return "picked-right";
    return "available";
  };

  const draftDone = currentTurn === null && (picks.left !== undefined || picks.right !== undefined);

  return (
    <div className={styles.container}>
      <h3 className={styles.heading}>Draft Mode</h3>

      {currentTurn && (
        <div className={`${styles.turnBanner} ${isMyTurn ? styles.turnBannerActive : ""}`}>
          {isMyTurn ? (
            <span>
              Your turn to <strong>{currentTurn.action === "ban" ? "BAN" : "PICK"}</strong>
            </span>
          ) : (
            <span>
              Opponent is {currentTurn.action === "ban" ? "banning" : "picking"}...
            </span>
          )}
        </div>
      )}

      {draftDone && (
        <div className={styles.turnBanner}>
          <span>Selections locked!</span>
        </div>
      )}

      <div className={styles.grid}>
        {pool.map((r) => {
          const state = getCardState(r);
          const isAvailable = state === "available";
          const canInteract = isMyTurn && isAvailable;

          return (
            <button
              key={r.id}
              className={`${styles.card} ${styles[`card_${state.replace("-", "_")}`] || ""}`}
              disabled={!canInteract}
              onClick={() => canInteract && onAction(r.id)}
            >
              {state === "banned" && <div className={styles.bannedOverlay}>BANNED</div>}
              {(state === "picked-left" || state === "picked-right") && (
                <div className={styles.pickedOverlay}>
                  {state === "picked-left" ? "LEFT" : "RIGHT"}
                </div>
              )}

              {r.logo && !imgErrors.has(r.id) ? (
                <img
                  src={r.logo}
                  alt={r.name}
                  className={styles.cardLogo}
                  onError={() => handleImgError(r.id)}
                />
              ) : (
                <div className={styles.cardLogoFallback}>
                  {r.name.charAt(0)}
                </div>
              )}
              <span className={styles.cardName}>{r.name}</span>
              <span className={styles.cardLevel}>Level {r.level}</span>
            </button>
          );
        })}
      </div>

      {currentTurn && isMyTurn && (
        <p className={styles.hint}>
          {currentTurn.action === "ban"
            ? "Tap a restaurant to remove it from the pool"
            : "Tap a restaurant to claim it as your stake"}
        </p>
      )}
    </div>
  );
}
