"use client";

import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { playPop, speak } from "./audio";
import { DifficultyLevel, GameMode, PhaseTwoMode, RoundResult, difficultyLevels, generateChallenge, recommendDifficulty } from "./challenges";
import { PhaseTwoGame } from "./phase-two-game";
import { trackEvent } from "./telemetry";

const games: { id: GameMode; icon: string; title: string; color: string }[] = [
  { id: "bubbles", icon: "🫧", title: "Bubble Pop", color: "from-sky-300 to-blue-400" },
  { id: "monster", icon: "🍌", title: "Feed the Monster", color: "from-amber-200 to-orange-300" },
  { id: "matching", icon: "🔢", title: "Shape Match", color: "from-violet-300 to-fuchsia-400" },
  { id: "addition", icon: "🪄", title: "Magic Blender", color: "from-fuchsia-200 to-pink-300" },
  { id: "subtraction", icon: "🍪", title: "Monster Snack", color: "from-orange-200 to-rose-300" },
  { id: "big_small", icon: "🛝", title: "Jungle Seesaw", color: "from-lime-200 to-emerald-300" },
  { id: "ascending", icon: "🚀", title: "Rocket Stairs", color: "from-indigo-200 to-sky-300" },
  { id: "descending", icon: "🌈", title: "Rainbow Slide", color: "from-pink-200 to-purple-300" },
];

const numberWords = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const fruits = ["🍌", "🍎", "🍓"];
function isPhaseTwoMode(mode: GameMode): mode is PhaseTwoMode {
  return mode === "addition" ||
    mode === "subtraction" ||
    mode === "big_small" ||
    mode === "ascending" ||
    mode === "descending";
}

function readDifficulty(): DifficultyLevel {
  const stored = window.localStorage.getItem("kidsfundoo:difficulty");
  return difficultyLevels.includes(stored as DifficultyLevel) ? stored as DifficultyLevel : "low";
}

export function Playground() {
  const [activeGame, setActiveGame] = useState<GameMode>("bubbles");
  const [sessionId, setSessionId] = useState("");
  const [difficultyLevel, setDifficultyLevel] = useState<DifficultyLevel>("low");
  const [adaptivePlay, setAdaptivePlay] = useState(true);
  const [roundResults, setRoundResults] = useState<RoundResult[]>([]);
  const [roundKey, setRoundKey] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [showParents, setShowParents] = useState(false);
  const [gateHeld, setGateHeld] = useState(false);
  const [gateStarted, setGateStarted] = useState(0);
  const [poppedBubbles, setPoppedBubbles] = useState<number[]>([]);
  const [requestFruit, setRequestFruit] = useState("🍌");
  const [requestCount, setRequestCount] = useState(3);
  const [fedCount, setFedCount] = useState(0);
  const [selectedFruit, setSelectedFruit] = useState<number | null>(null);
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [attemptCount, setAttemptCount] = useState(0);
  const [celebration, setCelebration] = useState(false);

  useEffect(() => {
    setSessionId(crypto.randomUUID());
    const preference = window.localStorage.getItem("kidsfundoo:sound");
    if (preference !== null) setSoundOn(preference === "on");
    setDifficultyLevel(readDifficulty());
    setAdaptivePlay(window.localStorage.getItem("kidsfundoo:adaptive") !== "off");
  }, []);

  const onGameEvent = useCallback(
    (eventType: Parameters<typeof trackEvent>[1], mode = activeGame, details: Parameters<typeof trackEvent>[3] = {}) => {
      return trackEvent(sessionId, eventType, mode, details);
    },
    [activeGame, sessionId],
  );

  const resetGame = useCallback((mode: GameMode) => {
    setActiveGame(mode);
    setPoppedBubbles([]);
    setFedCount(0);
    setSelectedFruit(null);
    setSelectedNumber(null);
    setMatched([]);
    setAttemptCount(0);
    setCelebration(false);
    setRoundKey((current) => current + 1);
    if (mode === "monster") {
      const nextFruit = fruits[Math.floor(Math.random() * fruits.length)];
      const nextCount = Math.floor(Math.random() * 3) + 2;
      setRequestFruit(nextFruit);
      setRequestCount(nextCount);
      speak(`${numberWords[nextCount - 1]} ${nextFruit === "🍌" ? "bananas" : nextFruit === "🍎" ? "apples" : "strawberries"} please!`, soundOn);
    }
  }, [soundOn]);

  const celebrate = useCallback(() => {
    setCelebration(true);
    playPop(soundOn);
    speak("Yay!", soundOn);
    void onGameEvent("level_completed");
  }, [onGameEvent, soundOn]);

  const popBubble = (index: number) => {
    if (poppedBubbles.includes(index)) return;
    const nextCount = poppedBubbles.length + 1;
    setPoppedBubbles((current) => [...current, index]);
    playPop(soundOn);
    speak(numberWords[nextCount - 1], soundOn);
    void onGameEvent("item_tapped", "bubbles", { item_kind: "bubble", attempt_count: nextCount });
    if (nextCount === 10) celebrate();
  };

  const feedFruit = (index: number, dragged: boolean) => {
    const nextAttempts = attemptCount + 1;
    setAttemptCount(nextAttempts);
    setSelectedFruit(null);
    if (fruits[index] !== requestFruit) {
      speak("Try that one!", soundOn);
      void onGameEvent("target_missed", "monster", {
        item_kind: fruits[index] ?? "unknown",
        attempt_count: nextAttempts,
      });
      return;
    }

    const nextCount = fedCount + 1;
    setFedCount(nextCount);
    playPop(soundOn);
    speak("Yummy!", soundOn);
    void onGameEvent(dragged ? "item_dragged" : "item_tapped", "monster", {
      item_kind: fruits[index],
      attempt_count: nextAttempts,
    });
    if (nextCount === requestCount) celebrate();
  };

  const matchNumber = (number: number, target: number, dragged: boolean) => {
    const nextAttempts = attemptCount + 1;
    setAttemptCount(nextAttempts);
    if (number === target) {
      const nextMatched = [...matched, target];
      setMatched(nextMatched);
      setSelectedNumber(null);
      playPop(soundOn);
      speak(numberWords[target - 1], soundOn);
      void onGameEvent(dragged ? "item_dragged" : "item_tapped", "matching", {
        item_kind: `number_${number}`,
        attempt_count: nextAttempts,
      });
      if (nextMatched.length === 5) celebrate();
    } else {
      setSelectedNumber(null);
      speak("Try again!", soundOn);
      void onGameEvent("target_missed", "matching", {
        item_kind: `number_${number}`,
        attempt_count: nextAttempts,
      });
    }
  };

  const changeSound = () => {
    setSoundOn((current) => {
      const next = !current;
      window.localStorage.setItem("kidsfundoo:sound", next ? "on" : "off");
      return next;
    });
  };

  const setDifficulty = (level: DifficultyLevel) => {
    setDifficultyLevel(level);
    setRoundKey((current) => current + 1);
    window.localStorage.setItem("kidsfundoo:difficulty", level);
  };

  const handlePhaseTwoRoundComplete = (
    accuracy: number,
    level: DifficultyLevel,
    serverSuggestion: DifficultyLevel | null,
  ) => {
    const recent = [...roundResults, { accuracy, difficultyLevel: level }].slice(-6);
    setRoundResults(recent);
    if (adaptivePlay) setDifficulty(serverSuggestion ?? recommendDifficulty(level, recent));
  };

  const finishParentGate = () => {
    if (gateHeld && Date.now() - gateStarted >= 1800) setShowParents(true);
    setGateHeld(false);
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
            onPointerDown={() => {
              setGateStarted(Date.now());
              setGateHeld(true);
            }}
            onPointerUp={finishParentGate}
            onPointerLeave={() => setGateHeld(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                setGateStarted(Date.now());
                setGateHeld(true);
              }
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

      <nav className="game-picker" aria-label="Choose a game">
        {games.map((game) => (
          <button
            key={game.id}
            className={`game-card bg-gradient-to-br ${game.color} ${activeGame === game.id ? "game-card-active" : ""}`}
            onClick={() => resetGame(game.id)}
            aria-pressed={activeGame === game.id}
          >
            <span className="game-icon" aria-hidden="true">{game.icon}</span>
            <span className="game-title">{game.title}</span>
          </button>
        ))}
      </nav>

      <section className="play-stage" aria-label={`${games.find((game) => game.id === activeGame)?.title} game`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeGame}
            className="game-panel"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {activeGame === "bubbles" && (
              <div className="bubble-game">
                <div className="stage-heading">
                  <div><span className="stage-emoji">🫧</span><h2>Bubble Pop</h2></div>
                  <span className="progress-pill">{Math.min(poppedBubbles.length, 10)} <span aria-hidden="true">✨</span></span>
                </div>
                {celebration ? (
                  <Celebration onReplay={() => resetGame("bubbles")} />
                ) : (
                  <>
                    <p className="voice-hint" aria-hidden="true">Pop the bubbles!</p>
                    <div className="bubble-field">
                      {Array.from({ length: 10 }, (_, index) => {
                        if (poppedBubbles.includes(index)) return null;
                        return (
                          <motion.button
                            key={index}
                            className={`bubble bubble-${index % 5}`}
                            aria-label={`Pop bubble ${index + 1}`}
                            initial={{ scale: 0 }}
                            animate={{ scale: 1, y: [0, -8, 0] }}
                            exit={{ scale: 1.6, opacity: 0 }}
                            transition={{ y: { repeat: Infinity, duration: 2 + (index % 3) * 0.35 } }}
                            onClick={() => popBubble(index)}
                          >
                            <span aria-hidden="true">{["🐠", "🐸", "🦋", "🐙", "🐥"][index % 5]}</span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {activeGame === "monster" && (
              <div className="monster-game">
                <div className="stage-heading">
                  <div><span className="stage-emoji">🍎</span><h2>Feed the Monster</h2></div>
                  <button className="small-replay" onClick={() => resetGame("monster")} aria-label="New monster snack">↻</button>
                </div>
                {celebration ? (
                  <Celebration onReplay={() => resetGame("monster")} />
                ) : (
                  <div className="feeding-area">
                    <div className="thought-bubble" aria-label={`${requestCount} ${requestFruit}`}>
                      {Array.from({ length: requestCount }, (_, index) => <span key={index}>{requestFruit}</span>)}
                    </div>
                    <motion.button
                      className="monster"
                      aria-label={`Feed monster ${requestFruit}`}
                      animate={{ y: [0, -7, 0], rotate: [-2, 2, -2] }}
                      transition={{ repeat: Infinity, duration: 2.6 }}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault();
                        const fruitIndex = Number(event.dataTransfer.getData("text/plain"));
                        feedFruit(fruitIndex, true);
                      }}
                      onClick={() => selectedFruit !== null && feedFruit(selectedFruit, false)}
                    >
                      <span aria-hidden="true">👾</span>
                      <span className="monster-mouth" aria-hidden="true">◡</span>
                    </motion.button>
                    <div className="fruit-tray" aria-label="Fruit">
                      {fruits.map((fruit, index) => (
                        <button
                          key={fruit}
                          className={`fruit-button ${selectedFruit === index ? "fruit-selected" : ""}`}
                          draggable
                          aria-label={`Choose ${fruit}`}
                          onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))}
                          onClick={() => setSelectedFruit(index)}
                        >
                          {fruit}
                        </button>
                      ))}
                    </div>
                    <p className="tiny-feedback" aria-live="polite">
                      {selectedFruit === null ? " " : "Tap the monster!"}
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeGame === "matching" && (
              <div className="matching-game">
                <div className="stage-heading">
                  <div><span className="stage-emoji">🔢</span><h2>Shape Match</h2></div>
                  <button className="small-replay" onClick={() => resetGame("matching")} aria-label="Start matching again">↻</button>
                </div>
                {celebration ? (
                  <Celebration onReplay={() => resetGame("matching")} />
                ) : (
                  <div className="match-area">
                    <div className="number-pieces">
                      {[1, 2, 3, 4, 5].filter((number) => !matched.includes(number)).map((number) => (
                        <button
                          key={number}
                          className={`number-piece ${selectedNumber === number ? "number-selected" : ""}`}
                          draggable
                          aria-label={`Number ${number}`}
                          onClick={() => setSelectedNumber(number)}
                          onDragStart={(event) => event.dataTransfer.setData("text/plain", String(number))}
                        >
                          {number}
                        </button>
                      ))}
                    </div>
                    <div className="number-targets">
                      {[1, 2, 3, 4, 5].map((number) => (
                        <button
                          key={number}
                          className={`number-target ${matched.includes(number) ? "target-matched" : ""}`}
                          aria-label={`Match number ${number}`}
                          onClick={() => selectedNumber !== null && matchNumber(selectedNumber, number, false)}
                          onDragOver={(event) => event.preventDefault()}
                          onDrop={(event) => {
                            event.preventDefault();
                            const draggedNumber = Number(event.dataTransfer.getData("text/plain"));
                            matchNumber(draggedNumber, number, true);
                          }}
                        >
                          {matched.includes(number) ? number : <span aria-hidden="true">✧</span>}
                        </button>
                      ))}
                    </div>
                    <p className="tiny-feedback" aria-live="polite">{selectedNumber === null ? " " : "Choose a glowing spot!"}</p>
                  </div>
                )}
              </div>
            )}
            {isPhaseTwoMode(activeGame) && (
              <PhaseTwoGame
                key={`${activeGame}-${roundKey}`}
                mode={activeGame}
                difficultyLevel={difficultyLevel}
                soundOn={soundOn}
                onEvent={(eventType, details) => onGameEvent(eventType, activeGame, details)}
                onRoundComplete={handlePhaseTwoRoundComplete}
                onReplay={() => setRoundKey((current) => current + 1)}
              />
            )}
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
                {difficultyLevels.map((level) => (
                  <button
                    key={level}
                    className={`difficulty-option ${difficultyLevel === level ? "difficulty-option-active" : ""}`}
                    aria-pressed={difficultyLevel === level}
                    onClick={() => setDifficulty(level)}
                  >
                    <strong>{level === "low" ? "Low" : level === "medium" ? "Medium" : "High"}</strong>
                    <span>{level === "low" ? "1–9" : level === "medium" ? "10–20" : "10–99"}</span>
                  </button>
                ))}
              </div>
              <button
                className="setting-row adaptive-setting"
                role="switch"
                aria-checked={adaptivePlay}
                onClick={() => {
                  setAdaptivePlay((current) => {
                    const next = !current;
                    window.localStorage.setItem("kidsfundoo:adaptive", next ? "on" : "off");
                    return next;
                  });
                }}
              >
                <span>Adjust as we play</span><span>{adaptivePlay ? "On ✨" : "Off"}</span>
              </button>
            </div>
            <p className="privacy-note">Play is anonymous. This device keeps your play preferences.</p>
          </section>
        </div>
      )}
    </main>
    </MotionConfig>
  );
}

function Celebration({ onReplay }: { onReplay: () => void }) {
  return (
    <div className="celebration" role="status">
      <motion.div
        className="celebration-stars"
        aria-hidden="true"
        animate={{ rotate: [0, 12, -12, 0], scale: [1, 1.1, 1] }}
        transition={{ repeat: Infinity, duration: 2 }}
      >🎉</motion.div>
      <h3>Hooray!</h3>
      <p>That was wonderful!</p>
      <button className="replay-button" onClick={onReplay}>Play again <span aria-hidden="true">↻</span></button>
    </div>
  );
}
