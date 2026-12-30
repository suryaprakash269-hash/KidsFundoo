"use client";

import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { DifficultyLevel, difficultyLevels, gameCatalog, categoryLabels } from "./challenges";
import { difficultyConfig } from "./challenges";
import { difficultyStore, useDifficultyStore } from "./difficulty-store";
import { MiniArcade } from "./mini-arcade";
import { fetchSessionStats, SessionStats } from "./telemetry";

const tierNames: Record<DifficultyLevel, string> = {
  small: "Small",
  medium: "Medium",
  difficult: "Difficult",
  hard: "Hard",
};

const tierRanges: Record<DifficultyLevel, string> = {
  small: "Age 2 · 1–5",
  medium: "Age 3 · 1–9",
  difficult: "Age 4 · 1–20",
  hard: "Age 5 · 10–99",
};

function readSound(): boolean {
  const preference = window.localStorage.getItem("kidsfundoo:sound");
  return preference !== "off";
}

export function Playground() {
  const { level: difficultyLevel, adaptive: adaptivePlay } = useDifficultyStore();
  const [activeGameId, setActiveGameId] = useState(gameCatalog[0].id);
  const [sessionId, setSessionId] = useState("");
  const [roundKey, setRoundKey] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [showParents, setShowParents] = useState(false);
  const [gateStarted, setGateStarted] = useState(0);
  const [stats, setStats] = useState<SessionStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  useEffect(() => {
    setSessionId(crypto.randomUUID());
    setSoundOn(readSound());
    difficultyStore.hydrate();
  }, []);

  const activeGame = gameCatalog.find((game) => game.id === activeGameId) ?? gameCatalog[0];

  const refreshStats = useCallback(async () => {
    if (!sessionId) return;
    setStatsLoading(true);
    const latest = await fetchSessionStats(sessionId);
    setStats(latest);
    setStatsLoading(false);
  }, [sessionId]);

  useEffect(() => {
    if (showParents) void refreshStats();
  }, [refreshStats, showParents]);

  const changeSound = () => {
    setSoundOn((current) => {
      const next = !current;
      window.localStorage.setItem("kidsfundoo:sound", next ? "on" : "off");
      return next;
    });
  };

  const startGame = (gameId: typeof activeGameId) => {
    setActiveGameId(gameId);
    setRoundKey((current) => current + 1);
  };

  const finishParentGate = () => {
    if (Date.now() - gateStarted >= 1600) setShowParents(true);
    setGateStarted(0);
  };

  const applyDifficultySuggestion = (level: DifficultyLevel) => {
    if (adaptivePlay) difficultyStore.setLevel(level);
  };

  return (
    <MotionConfig reducedMotion="user">
      <main className="app-shell">
        <header className="top-bar">
          <div className="brand" aria-label="KidsFundoo">
            <span className="brand-mark" aria-hidden="true">✦</span>
            <span>KidsFundoo</span>
          </div>
          <div className="top-actions">
            <button className="round-control sound-toggle" onClick={changeSound} aria-label={soundOn ? "Turn sound off" : "Turn sound on"}>
              {soundOn ? "🔊" : "🔇"}
            </button>
            <button
              className="parent-gate"
              aria-label="Press and hold for parent settings"
              onPointerDown={() => setGateStarted(Date.now())}
              onPointerUp={finishParentGate}
              onPointerCancel={() => setGateStarted(0)}
              onPointerLeave={() => setGateStarted(0)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") setGateStarted(Date.now());
              }}
              onKeyUp={finishParentGate}
            >
              <span aria-hidden="true">⚙️</span>
              <span>Grown-ups</span>
            </button>
          </div>
        </header>

        <section className="welcome">
          <motion.div
            className="sun"
            aria-hidden="true"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 34, ease: "linear" }}
          >✹</motion.div>
          <p className="eyebrow">A little play goes a long way</p>
          <h1>Let&apos;s have fun!</h1>
          <p className="welcome-copy">Pick a game and make something wonderful happen.</p>
        </section>

        <nav className="arcade-catalog" aria-label="Choose a game">
          {Object.entries(categoryLabels).map(([category, label]) => (
            <section className="arcade-category" key={category} aria-labelledby={`category-${category}`}>
              <h2 id={`category-${category}`}>{label}</h2>
              <div className="game-picker">
                {gameCatalog.filter((game) => game.category === category).map((game) => (
                  <button
                    key={game.id}
                    className={`game-card bg-gradient-to-br ${game.color} ${activeGameId === game.id ? "game-card-active" : ""}`}
                    onClick={() => startGame(game.id)}
                    aria-pressed={activeGameId === game.id}
                  >
                    <span className="game-icon" aria-hidden="true">{game.icon}</span>
                    <span className="game-title">{game.title}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </nav>

        <section className="play-stage" aria-label={`${activeGame.title} game`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeGameId}-${difficultyLevel}`}
              className="game-panel"
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <MiniArcade
                game={activeGame}
                difficulty={difficultyLevel}
                soundOn={soundOn}
                sessionId={sessionId}
                roundKey={roundKey}
                onRoundFinished={refreshStats}
                onDifficultySuggestion={applyDifficultySuggestion}
              />
            </motion.div>
          </AnimatePresence>
        </section>

        <footer className="footer-note"><span aria-hidden="true">🌈</span> Made for little moments of wonder</footer>

        {showParents && (
          <div className="modal-backdrop" role="presentation" onClick={() => setShowParents(false)}>
            <section className="parent-modal" role="dialog" aria-modal="true" aria-labelledby="parent-title" onClick={(event) => event.stopPropagation()}>
              <button className="modal-close" onClick={() => setShowParents(false)} aria-label="Close parent settings">×</button>
              <span className="parent-icon" aria-hidden="true">🌼</span>
              <h2 id="parent-title">Grown-up corner</h2>
              <p>Little settings for a comfy play time.</p>
              <button className="setting-row" onClick={changeSound}>
                <span>Sound</span><span>{soundOn ? "On 🔊" : "Off 🔇"}</span>
              </button>
              <div className="difficulty-settings">
                <p>Play level</p>
                <div className="difficulty-picker">
                  {difficultyLevels.map((level) => {
                    const config = difficultyConfig[level];
                    return (
                      <button
                        key={level}
                        className={`difficulty-option ${difficultyLevel === level ? "difficulty-option-active" : ""}`}
                        aria-pressed={difficultyLevel === level}
                        onClick={() => difficultyStore.setLevel(level)}
                      >
                        <strong>{tierNames[level]}</strong>
                        <span>{tierRanges[level]}</span>
                        <span className="visually-hidden">{config.minChoices} to {config.maxChoices} choices</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  className="setting-row adaptive-setting"
                  role="switch"
                  aria-checked={adaptivePlay}
                  onClick={() => difficultyStore.setAdaptive(!adaptivePlay)}
                >
                  <span>Adjust as we play</span><span>{adaptivePlay ? "On ✨" : "Off"}</span>
                </button>
              </div>
              <section className="scorecard" aria-labelledby="scorecard-title">
                <div className="scorecard-heading">
                  <h3 id="scorecard-title">Play progress</h3>
                  <button className="scorecard-refresh" onClick={() => void refreshStats()} aria-label="Refresh play progress">↻</button>
                </div>
                {statsLoading ? <p>Loading play progress…</p> : stats ? (
                  <>
                    <div className="scorecard-totals">
                      <div><strong>{stats.rounds_played}</strong><span>Rounds</span></div>
                      <div><strong>{stats.correct_answers} ⭐</strong><span>Happy answers</span></div>
                      <div><strong>{stats.retry_attempts}</strong><span>Try-agains</span></div>
                    </div>
                    <div className="skill-stats">
                      {Object.entries(stats.by_skill).map(([skill, progress]) => {
                        const accuracy = Math.round(progress.accuracy * 100);
                        return (
                          <div className="skill-stat" key={skill}>
                            <span>{skillLabels[skill] ?? skill}</span>
                            <span>{accuracy}% · {progress.rounds_played} rounds</span>
                            <div className="skill-progress-track">
                              <span style={{ width: `${accuracy}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p>Play progress is unavailable right now. Your game will keep working.</p>
                )}
              </section>
              <p className="privacy-note">Play is anonymous. This device keeps your play preferences.</p>
            </section>
          </div>
        )}
      </main>
    </MotionConfig>
  );
}

const skillLabels: Record<string, string> = {
  counting: "Pop & count",
  addition: "Mix & make",
  subtraction: "Snack time",
  comparison: "Jungle friends",
  ordering: "Sky trails",
};
