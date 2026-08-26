"use client";

import { useMemo, useState } from "react";
import heroes from "@/data/heroes.json";

function HeroSlots({ title, ids, onRemove }) {
  const slots = [...ids, ...Array(5 - ids.length).fill(null)].slice(0, 5);
  return (
    <div className="panel">
      <p className="panel-label">{title}</p>
      <div className="slot-grid">
        {slots.map((id, i) =>
          id ? (
            <div key={id} className="slot" onClick={() => onRemove(id)}>
              <img
                src={heroes.find((h) => h.id === id)?.img}
                alt={heroes.find((h) => h.id === id)?.localized_name}
              />
              <div className="slot-remove">×</div>
            </div>
          ) : (
            <div key={`empty-${i}`} className="slot slot-empty">
              +
            </div>
          )
        )}
      </div>
    </div>
  );
}

const DEFAULT_VISIBLE_COUNT = 24;

const sortedByPopularity = [...heroes].sort(
  (a, b) => (a.popularity ?? 999) - (b.popularity ?? 999)
);

function HeroPicker({ label, selectedIds, disabledIds, onToggle }) {
  const [query, setQuery] = useState("");

  const filtered = query
    ? heroes.filter((h) =>
        h.localized_name.toLowerCase().includes(query.toLowerCase())
      )
    : sortedByPopularity.slice(0, DEFAULT_VISIBLE_COUNT);

  return (
    <div className="panel">
      <p className="panel-label">{label}</p>
      <input
        className="search-input"
        placeholder="Поиск героя..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {!query && (
        <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "-4px 0 8px" }}>
          Показаны {DEFAULT_VISIBLE_COUNT} популярных героев — остальные найдутся через поиск
        </p>
      )}
      <div className="hero-grid">
        {filtered.map((h) => {
          const isSelected = selectedIds.includes(h.id);
          const isDisabled = !isSelected && disabledIds.includes(h.id);
          return (
            <div
              key={h.id}
              className={`hero-tile ${isDisabled ? "disabled" : ""}`}
              style={isSelected ? { borderColor: "var(--accent)" } : undefined}
              onClick={() => !isDisabled && onToggle(h.id)}
              title={h.localized_name}
            >
              <img src={h.img} alt={h.localized_name} />
              <div className="hero-tile-name">{h.localized_name}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Home() {
  const [enemy, setEnemy] = useState([]);
  const [allies, setAllies] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const takenIds = useMemo(() => [...enemy, ...allies], [enemy, allies]);

  function toggleEnemy(id) {
    setEnemy((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 5)
    );
  }

  function toggleAlly(id) {
    setAllies((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 5)
    );
  }

  async function fetchCounters(nextEnemy, nextAllies) {
    if (nextEnemy.length === 0) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/counters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enemy: nextEnemy, allies: nextAllies }),
      });
      const data = await res.json();
      setResults(data.results || []);
    } finally {
      setLoading(false);
    }
  }

  function handleToggleEnemy(id) {
    const next = enemy.includes(id)
      ? enemy.filter((x) => x !== id)
      : [...enemy, id].slice(0, 5);
    setEnemy(next);
    fetchCounters(next, allies);
  }

  function handleToggleAlly(id) {
    const next = allies.includes(id)
      ? allies.filter((x) => x !== id)
      : [...allies, id].slice(0, 5);
    setAllies(next);
    fetchCounters(enemy, next);
  }

  function heroName(id) {
    return heroes.find((h) => h.id === id)?.localized_name || "";
  }

  return (
    <div className="container">
      <h1>Counter draft</h1>
      <p className="subtitle">
        Выбери героев соперника — справа появятся контрпики по статистике OpenDota
      </p>

      <div className="layout">
        <div>
          <HeroSlots title="Команда соперника" ids={enemy} onRemove={handleToggleEnemy} />
          <HeroSlots title="Моя команда" ids={allies} onRemove={handleToggleAlly} />

          <div style={{ marginTop: 16 }}>
            <HeroPicker
              label="Герои соперника"
              selectedIds={enemy}
              disabledIds={takenIds}
              onToggle={handleToggleEnemy}
            />
          </div>
          <div style={{ marginTop: 16 }}>
            <HeroPicker
              label="Моя команда"
              selectedIds={allies}
              disabledIds={takenIds}
              onToggle={handleToggleAlly}
            />
          </div>
        </div>

        <div className="panel">
          <p className="panel-label">Рекомендованные контрпики</p>
          {enemy.length === 0 && (
            <div className="empty-hint">Выбери хотя бы одного героя соперника</div>
          )}
          {loading && <div className="empty-hint">Считаю...</div>}
          {!loading &&
            results.map((r) => (
              <div key={r.hero.id} className="result-row">
                <div className="result-left">
                  <div className="result-avatar">
                    <img src={r.hero.img} alt={r.hero.localized_name} />
                  </div>
                  <div>
                    <p className="result-name">{r.hero.localized_name}</p>
                    <p className="result-sub">
                      против {r.against.map((a) => heroName(a.hero.id)).join(", ")}
                    </p>
                  </div>
                </div>
                <span className="result-wr">{(r.winRate * 100).toFixed(1)}%</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
