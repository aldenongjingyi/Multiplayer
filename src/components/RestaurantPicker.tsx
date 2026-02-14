"use client";

import { useState, useMemo } from "react";
import type { Restaurant } from "@/lib/types";
import styles from "./RestaurantPicker.module.css";

interface RestaurantPickerProps {
  restaurants: Restaurant[];
  onConfirm: (restaurantId: number) => void;
  locked: boolean;
}

export default function RestaurantPicker({
  restaurants,
  onConfirm,
  locked,
}: RestaurantPickerProps) {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [imgErrors, setImgErrors] = useState<Set<number>>(new Set());

  const filtered = useMemo(() => {
    if (!search.trim()) return restaurants;
    const q = search.toLowerCase();
    return restaurants.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.level.toLowerCase().includes(q)
    );
  }, [restaurants, search]);

  const handleImgError = (id: number) => {
    setImgErrors((prev) => new Set(prev).add(id));
  };

  if (locked) {
    const picked = restaurants.find((r) => r.id === selectedId);
    return (
      <div className={styles.lockedContainer}>
        <div className={styles.lockedBadge}>Locked In</div>
        {picked && (
          <div className={styles.lockedCard}>
            {picked.logo && !imgErrors.has(picked.id) ? (
              <img
                src={picked.logo}
                alt={picked.name}
                className={styles.lockedLogo}
                onError={() => handleImgError(picked.id)}
              />
            ) : (
              <div className={styles.logoFallback}>
                {picked.name.charAt(0)}
              </div>
            )}
            <span className={styles.lockedName}>{picked.name}</span>
            <span className={styles.lockedLevel}>Level {picked.level}</span>
          </div>
        )}
        <p className={styles.lockedHint}>Waiting for opponent...</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <h3 className={styles.heading}>Pick Your Restaurant</h3>
      <p className={styles.subtitle}>Loser eats their pick</p>

      <input
        type="text"
        className={`input-field ${styles.search}`}
        placeholder="Search restaurants..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className={styles.list}>
        {filtered.map((r) => (
          <button
            key={r.id}
            className={`${styles.item} ${selectedId === r.id ? styles.itemSelected : ""}`}
            onClick={() => setSelectedId(r.id)}
          >
            {r.logo && !imgErrors.has(r.id) ? (
              <img
                src={r.logo}
                alt={r.name}
                className={styles.itemLogo}
                onError={() => handleImgError(r.id)}
              />
            ) : (
              <div className={styles.itemLogoFallback}>
                {r.name.charAt(0)}
              </div>
            )}
            <div className={styles.itemInfo}>
              <span className={styles.itemName}>{r.name}</span>
              <span className={styles.itemLevel}>Level {r.level}</span>
            </div>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className={styles.noResults}>No restaurants found</p>
        )}
      </div>

      <button
        className="btn-primary"
        style={{ width: "100%", marginTop: 12 }}
        disabled={selectedId === null}
        onClick={() => selectedId !== null && onConfirm(selectedId)}
      >
        Confirm Selection
      </button>
    </div>
  );
}
