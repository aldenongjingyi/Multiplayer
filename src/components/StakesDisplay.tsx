"use client";

import { useState } from "react";
import type { Restaurant, PlayerSide } from "@/lib/types";
import styles from "./StakesDisplay.module.css";

interface StakesDisplayProps {
  left: Restaurant;
  right: Restaurant;
  score: { left: number; right: number };
  winScore: number;
  mySide: PlayerSide;
}

export default function StakesDisplay({
  left,
  right,
  score,
  winScore,
  mySide,
}: StakesDisplayProps) {
  const [imgErrors, setImgErrors] = useState<Set<string>>(new Set());

  const handleImgError = (side: string) => {
    setImgErrors((prev) => new Set(prev).add(side));
  };

  const leftDanger = score.left >= winScore - 1;
  const rightDanger = score.right >= winScore - 1;

  return (
    <div className={styles.container}>
      <StakeCard
        restaurant={left}
        side="left"
        mySide={mySide}
        danger={leftDanger}
        imgError={imgErrors.has("left")}
        onImgError={() => handleImgError("left")}
      />
      <StakeCard
        restaurant={right}
        side="right"
        mySide={mySide}
        danger={rightDanger}
        imgError={imgErrors.has("right")}
        onImgError={() => handleImgError("right")}
      />
    </div>
  );
}

function StakeCard({
  restaurant,
  side,
  mySide,
  danger,
  imgError,
  onImgError,
}: {
  restaurant: Restaurant;
  side: PlayerSide;
  mySide: PlayerSide;
  danger: boolean;
  imgError: boolean;
  onImgError: () => void;
}) {
  const isMe = side === mySide;

  return (
    <div
      className={`${styles.card} ${danger ? styles.cardDanger : ""} ${isMe ? styles.cardMe : ""}`}
    >
      {restaurant.logo && !imgError ? (
        <img
          src={restaurant.logo}
          alt={restaurant.name}
          className={styles.logo}
          onError={onImgError}
        />
      ) : (
        <div className={styles.logoFallback}>{restaurant.name.charAt(0)}</div>
      )}
      <div className={styles.info}>
        <span className={styles.name}>{restaurant.name}</span>
        <span className={styles.level}>{restaurant.level}</span>
      </div>
      <span className={styles.sideLabel}>{isMe ? "YOU" : "OPP"}</span>
    </div>
  );
}
