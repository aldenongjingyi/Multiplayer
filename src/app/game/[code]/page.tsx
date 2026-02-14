"use client";

import { useEffect, useState, useCallback, useRef, use } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { onMessage, send, isConnected } from "@/lib/socket";
import { playScore } from "@/lib/audio";
import type { GameState, PlayerSide, Restaurant, ServerMessage } from "@/lib/types";
import GameCanvas from "@/components/GameCanvas";
import EndScreen from "@/components/EndScreen";
import StakesDisplay from "@/components/StakesDisplay";
import styles from "./page.module.css";

const WIN_SCORE = 5;

export default function GamePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const searchParams = useSearchParams();
  const router = useRouter();
  const mySide = (searchParams.get("side") as PlayerSide) || "left";

  // Game state lives in a ref — NO re-renders on tick
  const gameStateRef = useRef<GameState | null>(null);

  const [score, setScore] = useState({ left: 0, right: 0 });
  const [gameOver, setGameOver] = useState<{
    winner: PlayerSide;
    loserRestaurant: Restaurant;
    winnerRestaurant: Restaurant;
  } | null>(null);

  // Stakes
  const [stakes, setStakes] = useState<{
    left: Restaurant;
    right: Restaurant;
  } | null>(null);
  const [showStakesIntro, setShowStakesIntro] = useState(false);
  const [introFading, setIntroFading] = useState(false);

  useEffect(() => {
    if (!isConnected()) {
      router.push("/");
      return;
    }

    const unsub = onMessage((msg: ServerMessage) => {
      switch (msg.type) {
        case "stakes_reveal":
          setStakes({ left: msg.left, right: msg.right });
          setShowStakesIntro(true);
          setTimeout(() => setIntroFading(true), 2500);
          setTimeout(() => setShowStakesIntro(false), 3000);
          break;
        case "game_state":
          // Write to ref only — no React re-render
          gameStateRef.current = msg.state;
          break;
        case "score":
          setScore({ left: msg.left, right: msg.right });
          playScore();
          break;
        case "game_over":
          setGameOver({
            winner: msg.winner,
            loserRestaurant: msg.loserRestaurant,
            winnerRestaurant: msg.winnerRestaurant,
          });
          break;
        case "opponent_disconnected":
          break;
      }
    });

    return unsub;
  }, [router]);

  const handlePlayAgain = useCallback(() => {
    send({ type: "rematch" });
    setGameOver(null);
    gameStateRef.current = null;
    setScore({ left: 0, right: 0 });
    setStakes(null);
    setShowStakesIntro(false);
    setIntroFading(false);
    router.push(`/lobby/${code}?side=${mySide}`);
  }, [code, mySide, router]);

  return (
    <main className={styles.main}>
      {/* Stakes intro cinematic */}
      {showStakesIntro && stakes && (
        <div className={`${styles.stakesIntro} ${introFading ? styles.stakesIntroFading : ""}`}>
          <h2 className={styles.stakesTitle}>Tonight&apos;s Stakes</h2>
          <div className={styles.stakesCards}>
            <IntroCard restaurant={stakes.left} label="LEFT" />
            <span className={styles.stakesVs}>vs</span>
            <IntroCard restaurant={stakes.right} label="RIGHT" />
          </div>
          <p className={styles.stakesSubtitle}>Loser eats their pick.</p>
        </div>
      )}

      {/* Stakes display bar */}
      {stakes && !showStakesIntro && (
        <StakesDisplay
          left={stakes.left}
          right={stakes.right}
          score={score}
          winScore={WIN_SCORE}
          mySide={mySide}
        />
      )}

      <div className={styles.scoreBar}>
        <span className={`${styles.score} ${mySide === "left" ? styles.myScore : ""}`}>
          {score.left}
        </span>
        <span className={styles.scoreDivider}>:</span>
        <span className={`${styles.score} ${mySide === "right" ? styles.myScore : ""}`}>
          {score.right}
        </span>
      </div>

      <div className={styles.canvasWrapper}>
        <GameCanvas gameStateRef={gameStateRef} />
      </div>

      {gameOver && (
        <EndScreen
          winner={gameOver.winner}
          mySide={mySide}
          loserRestaurant={gameOver.loserRestaurant}
          winnerRestaurant={gameOver.winnerRestaurant}
          onPlayAgain={handlePlayAgain}
        />
      )}
    </main>
  );
}

function IntroCard({
  restaurant,
  label,
}: {
  restaurant: Restaurant;
  label: string;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className={styles.introCard}>
      {restaurant.logo && !imgError ? (
        <img
          src={restaurant.logo}
          alt={restaurant.name}
          className={styles.introCardLogo}
          onError={() => setImgError(true)}
        />
      ) : (
        <div className={styles.introCardLogoFallback}>
          {restaurant.name.charAt(0)}
        </div>
      )}
      <span className={styles.introCardName}>{restaurant.name}</span>
      <span className={styles.introCardLabel}>{label}</span>
    </div>
  );
}
