"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { playPop, speak } from "./audio";
import {
  Challenge,
  DifficultyLevel,
  PhaseTwoMode,
  generateChallenge,
} from "./challenges";

type EventType = "item_tapped" | "item_dragged" | "target_missed" | "level_completed";

type EventDetails = {
  item_kind?: string;
  difficulty_level: DifficultyLevel;
  operands: number[];
  attempt_duration_ms: number;
  attempt_count?: number;
  correct_count?: number;
};

type PhaseTwoGameProps = {
  mode: PhaseTwoMode;
  difficultyLevel: DifficultyLevel;
  soundOn: boolean;
  onEvent: (type: EventType, details: EventDetails) => Promise<DifficultyLevel | null>;
  onRoundComplete: (
    accuracy: number,
    level: DifficultyLevel,
    serverSuggestion: DifficultyLevel | null,
  ) => void;
  onReplay: () => void;
};

const gameTitles: Record<PhaseTwoMode, string> = {
  addition: "Magic Blender",
  subtraction: "Monster Snack",
  big_small: "Jungle Seesaw",
  ascending: "Rocket Stairs",
  descending: "Rainbow Slide",
};

const fruitByMode: Record<PhaseTwoMode, string> = {
  addition: "🧸",
  subtraction: "🍪",
  big_small: "🐵",
  ascending: "🚀",
  descending: "🛝",
};

export function PhaseTwoGame({
  mode,
  difficultyLevel,
  soundOn,
  onEvent,
  onRoundComplete,
  onReplay,
}: PhaseTwoGameProps) {
  const [challenge, setChallenge] = useState(() => generateChallenge(mode, difficultyLevel));
  const [attemptCount, setAttemptCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [fedCount, setFedCount] = useState(0);
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [placements, setPlacements] = useState<(number | null)[]>([]);
  const [celebration, setCelebration] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  useEffect(() => {
    if (mode === "addition") speak("Put them together! How many now?", soundOn);
    else if (mode === "subtraction") speak(`Monster wants ${challenge.operands[1]} treats!`, soundOn);
    else if (mode === "big_small") {
      speak(challenge.comparison === "bigger" ? "Which number is bigger?" : "Which number is smaller?", soundOn);
    } else {
      speak(mode === "ascending" ? "Help the rocket climb!" : "Ready for a slide?", soundOn);
    }
  }, [challenge, mode, soundOn]);

  const elapsed = () => Math.max(0, Date.now() - startedAt);
  const details = (itemKind?: string, attempts = attemptCount, correct = correctCount): EventDetails => ({
    item_kind: itemKind,
    difficulty_level: difficultyLevel,
    operands: challenge.operands,
    attempt_duration_ms: elapsed(),
    attempt_count: attempts,
    correct_count: correct,
  });

  const completeRound = (attempts: number, correct: number) => {
    setCelebration(true);
    playPop(soundOn);
    speak("Hooray!", soundOn);
    const accuracy = attempts > 0 ? correct / attempts : 0;
    void onEvent("level_completed", details(undefined, attempts, correct)).then((suggestion) => {
      onRoundComplete(accuracy, difficultyLevel, suggestion);
    });
  };

  const recordMiss = (itemKind: string) => {
    const nextAttempts = attemptCount + 1;
    setAttemptCount(nextAttempts);
    speak("Let's try again!", soundOn);
    void onEvent("target_missed", details(itemKind, nextAttempts, correctCount));
  };

  const chooseAnswer = (value: number) => {
    const nextAttempts = attemptCount + 1;
    if (value !== challenge.answer) {
      setAttemptCount(nextAttempts);
      recordMiss(`number_${value}`);
      return;
    }

    setAttemptCount(nextAttempts);
    setCorrectCount((current) => current + 1);
    playPop(soundOn);
    speak(mode === "big_small" ? "You found it!" : "Yay!", soundOn);
    void onEvent("item_tapped", details(`number_${value}`, nextAttempts, correctCount + 1));
    completeRound(nextAttempts, correctCount + 1);
  };

  const feedTreat = (dragged: boolean) => {
    if (fedCount >= challenge.operands[1]) return;
    if (fedCount < challenge.operands[1]) {
      const nextFed = fedCount + 1;
      setFedCount(nextFed);
      playPop(soundOn);
      speak("Yum!", soundOn);
      void onEvent(dragged ? "item_dragged" : "item_tapped", details("treat"));
      if (nextFed === challenge.operands[1]) speak("Which number is left?", soundOn);
      return;
    }
  };

  const placeNumber = (number: number, slot: number, dragged: boolean) => {
    const expected = challenge.expectedOrder ?? [];
    const nextAttempts = attemptCount + 1;
    if (number !== expected[slot]) {
      setAttemptCount(nextAttempts);
      setSelectedNumber(null);
      setPlacements([]);
      recordMiss(`number_${number}`);
      return;
    }

    const nextCorrect = correctCount + 1;
    const nextPlacements = Array.from(
      { length: expected.length },
      (_, index) => placements[index] ?? null,
    );
    nextPlacements[slot] = number;
    setAttemptCount(nextAttempts);
    setCorrectCount(nextCorrect);
    setSelectedNumber(null);
    setPlacements(nextPlacements);
    void onEvent(dragged ? "item_dragged" : "item_tapped", details(`number_${number}`, nextAttempts, nextCorrect));
    if (nextPlacements.length === expected.length && nextPlacements.every((value) => value !== null)) {
      completeRound(nextAttempts, nextCorrect);
    }
  };

  const resetRound = () => {
    setChallenge(generateChallenge(mode, difficultyLevel));
    setAttemptCount(0);
    setCorrectCount(0);
    setFedCount(0);
    setSelectedNumber(null);
    setPlacements([]);
    setCelebration(false);
    setStartedAt(Date.now());
    speak(mode === "addition" ? "Put them together! How many now?" : "Ready, set, play!", soundOn);
  };

  return (
    <div className="phase-two-panel">
      <div className="stage-heading">
        <div><span className="stage-emoji" aria-hidden="true">{fruitByMode[mode]}</span><h2>{gameTitles[mode]}</h2></div>
        <button className="small-replay" onClick={resetRound} aria-label="Play a new round">↻</button>
      </div>
      <AnimatePresence mode="wait">
        {celebration ? (
          <motion.div className="celebration" key="celebrate" initial={{ scale: 0.85 }} animate={{ scale: 1 }}>
            <motion.div
              className="celebration-stars"
              aria-hidden="true"
              animate={{ rotate: [0, 12, -12, 0], scale: [1, 1.1, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >🎉</motion.div>
            <h3>Hooray!</h3>
            <p>That was wonderful!</p>
            <button className="replay-button" onClick={onReplay}>Play again <span aria-hidden="true">↻</span></button>
          </motion.div>
        ) : (
          <motion.div key={`${mode}-${challenge.operands.join("-")}`} className="phase-two-play" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {mode === "addition" && (
              <AdditionPlay challenge={challenge} onChoose={chooseAnswer} />
            )}
            {mode === "subtraction" && (
              <SubtractionPlay
                challenge={challenge}
                fedCount={fedCount}
                onFeed={feedTreat}
                onChoose={chooseAnswer}
              />
            )}
            {mode === "big_small" && (
              <ComparisonPlay challenge={challenge} onChoose={chooseAnswer} />
            )}
            {(mode === "ascending" || mode === "descending") && (
              <OrderingPlay
                challenge={challenge}
                selectedNumber={selectedNumber}
                placements={placements}
                onSelect={setSelectedNumber}
                onPlace={placeNumber}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AdditionPlay({ challenge, onChoose }: { challenge: Challenge; onChoose: (value: number) => void }) {
  return (
    <>
      <div className="basket-combine">
        {challenge.operands.map((value, index) => (
          <div className="combine-basket" key={index}>
            <div className="quantity-number">{value}</div>
            <QuantityVisual value={value} item="🧸" />
            <span className="basket-art" aria-hidden="true">{index === 0 ? "🧺" : "🧺"}</span>
          </div>
        ))}
        <motion.div className="magic-pot" animate={{ scale: [1, 1.05, 1] }} transition={{ repeat: Infinity, duration: 1.8 }}>✨🪄✨</motion.div>
      </div>
      <p className="visually-hidden">Choose the number that matches the toys together.</p>
      <AnswerChoices challenge={challenge} onChoose={onChoose} />
    </>
  );
}

function SubtractionPlay({
  challenge,
  fedCount,
  onFeed,
  onChoose,
}: {
  challenge: Challenge;
  fedCount: number;
  onFeed: (dragged: boolean) => void;
  onChoose: (value: number) => void;
}) {
  const [selectedTreat, setSelectedTreat] = useState(false);
  const isChoosing = fedCount >= challenge.operands[1];
  return (
    <div className="snack-play">
      {!isChoosing ? (
        <>
          <div className="treat-plate">
            <span className="quantity-number">{challenge.operands[0]}</span>
            <QuantityVisual value={challenge.operands[0]} item="🍪" />
          </div>
          <div className="snack-thought" aria-label={`${challenge.operands[1]} treats`}>
            {Array.from({ length: challenge.operands[1] }, (_, index) => <span key={index}>🍪</span>)}
          </div>
          <div className="monster-feed-row">
            <motion.button
              className="snack-monster"
              aria-label="Feed the monster"
              onClick={() => selectedTreat && onFeed(false)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                setSelectedTreat(false);
                onFeed(true);
              }}
            >👾</motion.button>
            <button
              className={`feed-treat ${selectedTreat ? "fruit-selected" : ""}`}
              aria-label="Pick up a cookie"
              draggable
              onClick={() => setSelectedTreat(true)}
              onDragStart={(event) => event.dataTransfer.setData("text/plain", "cookie")}
            >🍪</button>
            <span className="feed-progress" aria-live="polite">{fedCount} / {challenge.operands[1]}</span>
          </div>
        </>
      ) : (
        <>
          <div className="remaining-plate">
            <QuantityVisual value={challenge.answer ?? 0} item="🍪" />
            <span className="question-mark" aria-hidden="true">✨</span>
          </div>
          <p className="visually-hidden">Choose how many treats are left.</p>
          <AnswerChoices challenge={challenge} onChoose={onChoose} />
        </>
      )}
    </div>
  );
}

function ComparisonPlay({ challenge, onChoose }: { challenge: Challenge; onChoose: (value: number) => void }) {
  const left = challenge.operands[0];
  const right = challenge.operands[1];
  const leftIsHeavier = left > right;
  return (
    <>
      <div
        className={`seesaw ${leftIsHeavier ? "seesaw-left-heavy" : "seesaw-right-heavy"}`}
        aria-label={`Pick the ${challenge.comparison} number`}
      >
        {challenge.operands.map((value, index) => (
          <button className="seesaw-seat" key={index} onClick={() => onChoose(value)} aria-label={`Choose number ${value}`}>
            <span aria-hidden="true">{index === 0 ? "🐯" : "🐵"}</span>
            <strong>{value}</strong>
          </button>
        ))}
        <span className="seesaw-board" aria-hidden="true" />
        <span className="seesaw-base" aria-hidden="true" />
      </div>
    </>
  );
}

function OrderingPlay({
  challenge,
  selectedNumber,
  placements,
  onSelect,
  onPlace,
}: {
  challenge: Challenge;
  selectedNumber: number | null;
  placements: (number | null)[];
  onSelect: (number: number | null) => void;
  onPlace: (number: number, slot: number, dragged: boolean) => void;
}) {
  const order = challenge.expectedOrder ?? [];
  const placedValues = placements.filter((value): value is number => value !== null);
  return (
    <div className={`ordering-play ${challenge.gameMode}`}>
      <div className="order-scene" aria-hidden="true">
        {challenge.gameMode === "ascending" ? <span className="rocket-scene">🚀</span> : <span className="slide-scene">🛝</span>}
        <span className="order-direction">{challenge.gameMode === "ascending" ? "⬆️" : "⬇️"}</span>
      </div>
      <div className="order-tokens">
        {challenge.operands.filter((value) => !placedValues.includes(value)).map((value) => (
          <button
            key={value}
            className={`number-piece ${selectedNumber === value ? "number-selected" : ""}`}
            draggable
            aria-label={`Choose number ${value}`}
            onClick={() => onSelect(value)}
            onDragStart={(event) => event.dataTransfer.setData("text/plain", String(value))}
          >{value}</button>
        ))}
      </div>
      <div className="order-slots">
        {order.map((_, index) => (
          <button
            key={index}
            className={`order-slot ${placements[index] !== null && placements[index] !== undefined ? "order-slot-filled" : ""}`}
            aria-label={`Place number at position ${index + 1}`}
            onClick={() => selectedNumber !== null && onPlace(selectedNumber, index, false)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const value = Number(event.dataTransfer.getData("text/plain"));
              onPlace(value, index, true);
            }}
          >{placements[index] ?? <span aria-hidden="true">✧</span>}</button>
        ))}
      </div>
      <p className="visually-hidden">
        {challenge.gameMode === "ascending" ? "Help the rocket climb the steps." : "Help the character slide down."}
      </p>
    </div>
  );
}

function AnswerChoices({ challenge, onChoose }: { challenge: Challenge; onChoose: (value: number) => void }) {
  return (
    <div className="answer-choices">
      {challenge.choices.map((value) => (
        <button className="answer-token" key={value} onClick={() => onChoose(value)} aria-label={`Choose ${value}`}>
          <strong>{value}</strong>
          <span aria-hidden="true">{value < 10 ? Array.from({ length: value }, () => "✨").join("") : "✨"}</span>
        </button>
      ))}
    </div>
  );
}

function QuantityVisual({ value, item = "🍪" }: { value: number; item?: string }) {
  const bundles = Math.floor(value / 10);
  const singles = value % 10;
  return (
    <span className="quantity-visual" aria-hidden="true">
      {Array.from({ length: bundles }, (_, index) => <span className="quantity-bundle" key={`bundle-${index}`}>10 {item}</span>)}
      {Array.from({ length: singles }, (_, index) => <span className="quantity-single" key={`single-${index}`}>{item}</span>)}
      {value === 0 && <span className="quantity-zero">0</span>}
    </span>
  );
}
