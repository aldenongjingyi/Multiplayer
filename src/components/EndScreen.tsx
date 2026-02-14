"use client";

import { useEffect, useState } from "react";
import type { Restaurant, PlayerSide } from "@/lib/types";
import { playReveal } from "@/lib/audio";
import styles from "./EndScreen.module.css";

interface EndScreenProps {
  winner: PlayerSide;
  mySide: PlayerSide;
  loserRestaurant: Restaurant;
  winnerRestaurant: Restaurant;
  onPlayAgain: () => void;
}

export default function EndScreen({
  winner,
  mySide,
  loserRestaurant,
  winnerRestaurant,
  onPlayAgain,
}: EndScreenProps) {
  const [revealed, setRevealed] = useState(false);
  const [loserImgError, setLoserImgError] = useState(false);
  const [winnerImgError, setWinnerImgError] = useState(false);
  const iWon = winner === mySide;

  useEffect(() => {
    const timer = setTimeout(() => {
      setRevealed(true);
      playReveal();
    }, 800);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={styles.overlay}>
      <div className={styles.content}>
        <h2 className={styles.result}>{iWon ? "You Won!" : "You Lost!"}</h2>

        <div className={`${styles.reveal} ${revealed ? styles.revealed : ""}`}>
          <p className={styles.revealLabel}>
            {iWon ? "You chose where to eat:" : "The winner chose:"}
          </p>

          {/* Winner's restaurant - featured */}
          <div className={`${styles.restaurantCard} ${styles.featuredCard}`}>
            {winnerRestaurant.logo && !winnerImgError ? (
              <img
                src={winnerRestaurant.logo}
                alt={winnerRestaurant.name}
                className={styles.logo}
                onError={() => setWinnerImgError(true)}
              />
            ) : (
              <div className={styles.logoFallback}>
                {winnerRestaurant.name.charAt(0)}
              </div>
            )}

            <h3 className={styles.restaurantName}>{winnerRestaurant.name}</h3>
            <span className={styles.restaurantLevel}>
              Level {winnerRestaurant.level}
            </span>
          </div>

          {/* Loser's restaurant - dimmed */}
          <div className={`${styles.restaurantCard} ${styles.dimmedCard}`}>
            {loserRestaurant.logo && !loserImgError ? (
              <img
                src={loserRestaurant.logo}
                alt={loserRestaurant.name}
                className={styles.logoSmall}
                onError={() => setLoserImgError(true)}
              />
            ) : (
              <div className={styles.logoFallbackSmall}>
                {loserRestaurant.name.charAt(0)}
              </div>
            )}
            <div className={styles.dimmedInfo}>
              <span className={styles.dimmedName}>{loserRestaurant.name}</span>
              <span className={styles.dimmedLabel}>Loser&apos;s pick</span>
            </div>
          </div>
        </div>

        <button className="btn-primary" onClick={onPlayAgain} style={{ width: "100%", marginTop: 24 }}>
          Play Again
        </button>
      </div>
    </div>
  );
}
