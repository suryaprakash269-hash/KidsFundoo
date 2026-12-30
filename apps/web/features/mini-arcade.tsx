"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { playPop, speak } from "./audio";
import {
  Challenge,
  DifficultyLevel,
  GameDefinition,
  GameMode,
  generateChallenge,
} from "./challenges";
import { EventType, TelemetryDetails, trackEvent } from "./telemetry";

type MiniArcadeProps = {
  game: GameDefinition;
  difficulty: DifficultyLevel;
  soundOn: boolean;
  sessionId: string;
  roundKey: number;
  onRoundFinished: () => void;
  onDifficultySuggestion: (level: DifficultyLevel) => void;
};

const countingAnimals = ["🐠", "🐸", "🦋", "🐙", "🐥", "🐢", "🐬", "🦄"];
const numberWords = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const tensWords = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const shapeIcons = ["●", "■", "▲", "★"];
const previousMatchingSequences = new Map<GameMode, number[]>();
const snackIcons: Record<GameMode, string> = {
  bubble_pop_count: "🫧", feed_monster: "🍓", shape_number_match: "🔢", firefly_jar: "✨",
  magic_blender: "🍎", train_car_connect: "🚂", rocket_fuel_pods: "🚀", dino_egg_nest: "🥚",
  hungry_monster_snack: "🍪", balloon_pop_away: "🎈", frog_pond_jump: "🐸", cookie_jar_thief: "🍪",
  jungle_seesaw: "🐘", hot_air_balloon_race: "🎈", treasure_chest_picker: "🧰", hungry_alligator: "🐊",
  rocket_stairs: "🚀", rainbow_slide: "🌈", caterpillar_body_builder: "🐛", cloud_ladder_drop: "☁️",
};

function newRoundId(): string {
  return crypto.randomUUID();
}

export function MiniArcade({
  game,
  difficulty,
  soundOn,
  sessionId,
  roundKey,
  onRoundFinished,
  onDifficultySuggestion,
}: MiniArcadeProps) {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [roundId, setRoundId] = useState("");
  const [startedAt, setStartedAt] = useState(0);
  const [count, setCount] = useState(0);
  const [removed, setRemoved] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [placements, setPlacements] = useState<(number | null)[]>([]);
  const [celebration, setCelebration] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [feedback, setFeedback] = useState("");
  const soundRef = useRef(soundOn);
  const effectRoundKey = useRef("");
  const completed = useRef(false);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  const beginRound = useCallback(() => {
    const nextChallenge = generateChallenge(
      game.id,
      difficulty,
      Math.random,
      previousMatchingSequences.get(game.id),
    );
    if (game.id === "shape_number_match") {
      previousMatchingSequences.set(game.id, [...nextChallenge.choices]);
    }
    const nextRoundId = newRoundId();
    const now = Date.now();
    setChallenge(nextChallenge);
    setRoundId(nextRoundId);
    setStartedAt(now);
    setCount(0);
    setRemoved(0);
    setSelected(null);
    setPlacements([]);
    setCelebration(false);
    setAttempts(0);
    setCorrect(0);
    setFeedback("");
    completed.current = false;
    speak(promptFor(nextChallenge), soundRef.current);
    void trackEvent(sessionId, "level_started", game.id, {
      round_id: nextRoundId,
      skill_area: game.skillArea,
      difficulty_level: difficulty,
      operands: nextChallenge.operands,
      attempt_duration_ms: 0,
    });
  }, [difficulty, game, sessionId]);

  useEffect(() => {
    const key = `${game.id}:${difficulty}:${roundKey}:${sessionId}`;
    if (effectRoundKey.current === key) return;
    effectRoundKey.current = key;
    beginRound();
  }, [beginRound, difficulty, game.id, roundKey, sessionId]);

  const details = useCallback((challengeValue: Challenge): TelemetryDetails => ({
    round_id: roundId,
    skill_area: game.skillArea,
    difficulty_level: difficulty,
    operands: challengeValue.operands,
    attempt_duration_ms: Math.max(0, Date.now() - startedAt),
    ...(challengeValue.choices.length > 0 ? { choices: challengeValue.choices } : {}),
    ...(challengeValue.expectedOrder ? { expected_order: challengeValue.expectedOrder } : {}),
    ...(challengeValue.targetCount === undefined ? {} : { target_count: challengeValue.targetCount }),
    ...(challengeValue.answer === undefined ? {} : { answer: challengeValue.answer }),
    ...(challengeValue.comparison ? { comparison: challengeValue.comparison } : {}),
  }), [difficulty, game.skillArea, roundId, startedAt]);

  const sendEvent = useCallback((
    eventType: EventType,
    challengeValue: Challenge,
    extra: Partial<TelemetryDetails> = {},
  ) => trackEvent(sessionId, eventType, game.id, { ...details(challengeValue), ...extra }), [
    details,
    game.id,
    sessionId,
  ]);

  const finish = useCallback((nextAttempts: number, nextCorrect: number, challengeValue: Challenge) => {
    if (completed.current) return;
    completed.current = true;
    setCelebration(true);
    playPop(soundOn);
    speak("Hooray! You did it!", soundOn);
    void sendEvent("level_completed", challengeValue, {
      attempt_count: nextAttempts,
      correct_count: nextCorrect,
    }).then((suggestion) => {
      if (suggestion) onDifficultySuggestion(suggestion);
      onRoundFinished();
    });
  }, [onDifficultySuggestion, onRoundFinished, sendEvent, soundOn]);

  const recordAttempt = useCallback((
    isCorrect: boolean,
    itemKind: string,
    challengeValue: Challenge,
    eventType: EventType = "item_tapped",
  ) => {
    const nextAttempts = attempts + 1;
    const nextCorrect = correct + (isCorrect ? 1 : 0);
    setAttempts(nextAttempts);
    setCorrect(nextCorrect);
    if (!isCorrect) {
      setFeedback("Try again!");
      speak("Let's try again!", soundOn);
      void sendEvent("target_missed", challengeValue, {
        item_kind: itemKind,
        attempt_count: nextAttempts,
        correct_count: correct,
        is_correct: false,
      });
      void sendEvent("answer_checked", challengeValue, {
        item_kind: itemKind,
        attempt_count: nextAttempts,
        correct_count: correct,
        is_correct: false,
      });
      return false;
    }
    setFeedback("Yay!");
    playPop(soundOn);
    void sendEvent(eventType, challengeValue, {
      item_kind: itemKind,
      attempt_count: nextAttempts,
      correct_count: nextCorrect,
    });
    void sendEvent("answer_checked", challengeValue, {
      item_kind: itemKind,
      attempt_count: nextAttempts,
      correct_count: nextCorrect,
      is_correct: true,
    });
    return true;
  }, [attempts, correct, sendEvent, soundOn]);

  const chooseAnswer = (value: number) => {
    if (!challenge || completed.current) return;
    const isCorrect = recordAttempt(value === challenge.answer, `number_${value}`, challenge);
    if (isCorrect) finish(attempts + 1, correct + 1, challenge);
  };

  const countOne = () => {
    if (!challenge || completed.current) return;
    const nextCount = count + 1;
    setCount(nextCount);
    if (!recordAttempt(true, "countable_item", challenge)) return;
    speak(countWord(nextCount), soundOn);
    if (nextCount >= (challenge.targetCount ?? 0)) finish(attempts + 1, correct + 1, challenge);
  };

  const feedOne = (dragged: boolean) => {
    if (!challenge || completed.current || count >= (challenge.targetCount ?? 0)) return;
    const nextCount = count + 1;
    setCount(nextCount);
    if (!recordAttempt(true, "fruit", challenge, dragged ? "item_dragged" : "item_tapped")) return;
    speak(
      `${countWord(nextCount)}! ${countWord(Math.max(0, (challenge.targetCount ?? 0) - nextCount))} more to go!`,
      soundOn,
    );
    if (nextCount >= (challenge.targetCount ?? 0)) finish(attempts + 1, correct + 1, challenge);
  };

  const removeOne = (dragged: boolean) => {
    if (!challenge || completed.current || removed >= challenge.operands[1]) return;
    const nextRemoved = removed + 1;
    setRemoved(nextRemoved);
    playPop(soundOn);
    speak("Yum!", soundOn);
    void sendEvent(dragged ? "item_dragged" : "item_tapped", challenge, {
      item_kind: "snack",
      attempt_count: attempts,
      correct_count: correct,
    });
  };

  const placeNumber = (number: number, slot: number, dragged: boolean) => {
    if (!challenge || completed.current || placements[slot] !== null && placements[slot] !== undefined) return;
    const isCorrect = number === challenge.expectedOrder?.[slot];
    const accepted = recordAttempt(isCorrect, `number_${number}`, challenge, dragged ? "item_dragged" : "item_tapped");
    setSelected(null);
    if (!accepted) return;
    const next = [...placements];
    while (next.length < (challenge.expectedOrder?.length ?? 0)) next.push(null);
    next[slot] = number;
    setPlacements(next);
    if (next.length > 0 && next.every((value) => value !== null)) {
      finish(attempts + 1, correct + 1, challenge);
    }
  };

  const matchNumber = (number: number, target: number, dragged: boolean) => {
    if (!challenge || completed.current || placements.includes(target) || placements.includes(number)) return;
    const accepted = recordAttempt(number === target, `number_${number}`, challenge, dragged ? "item_dragged" : "item_tapped");
    setSelected(null);
    if (!accepted) return;
    const next = [...placements];
    next.push(target);
    setPlacements(next);
    if (next.length >= (challenge.expectedOrder?.length ?? 0)) {
      finish(attempts + 1, correct + 1, challenge);
    }
  };

  if (!challenge) {
    return <div className="arcade-loading" aria-live="polite">✨</div>;
  }

  const isCounting = game.category === "counting";
  const isAdding = game.category === "adding";
  const isTakingAway = game.category === "taking_away";
  const isComparing = game.category === "comparing";
  const isMatching = game.id === "shape_number_match";
  const isFeedMonster = game.id === "feed_monster";
  const isSubtraction = isTakingAway;

  return (
    <div className="phase-two-panel mini-arcade">
      <div className="stage-heading">
        <div><span className="stage-emoji" aria-hidden="true">{game.icon}</span><h2>{game.title}</h2></div>
        <button className="small-replay" onClick={beginRound} aria-label="Play a new round">↻</button>
      </div>
      {celebration ? (
        <Celebration onReplay={beginRound} />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={roundId}
            className={`arcade-play arcade-${game.category}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            {isCounting && !isMatching && (
              <CountingPlay
                challenge={challenge}
                game={game}
                count={count}
                onCount={countOne}
                feedOne={feedOne}
                isFeedMonster={isFeedMonster}
              />
            )}
            {isAdding && <AdditionPlay challenge={challenge} game={game} onChoose={chooseAnswer} />}
            {isSubtraction && (
              <SubtractionPlay
                challenge={challenge}
                game={game}
                removed={removed}
                onRemove={removeOne}
                onChoose={chooseAnswer}
              />
            )}
            {isComparing && <ComparisonPlay challenge={challenge} game={game} onChoose={chooseAnswer} />}
            {isMatching && (
              <MatchingPlay
                challenge={challenge}
                placements={placements}
                selected={selected}
                onSelect={setSelected}
                onMatch={matchNumber}
              />
            )}
            {game.category === "number_trails" && (
              <OrderingPlay
                challenge={challenge}
                game={game}
                placements={placements}
                selected={selected}
                onSelect={setSelected}
                onPlace={placeNumber}
              />
            )}
          </motion.div>
        </AnimatePresence>
      )}
      {!celebration && (
        <div className="arcade-feedback">
          <span className="arcade-progress" aria-live="polite">
            {isMatching
              ? `${placements.filter((value) => value !== null).length} / ${challenge.expectedOrder?.length ?? 0}`
              : isCounting
                ? `${count} / ${challenge.targetCount}`
                : isTakingAway
                  ? `${removed} / ${challenge.operands[1]}`
                  : `${correct} ✨`}
          </span>
          <span className="tiny-feedback" aria-live="polite">{feedback}</span>
        </div>
      )}
    </div>
  );
}

function promptFor(challenge: Challenge): string {
  if (challenge.gameMode === "feed_monster") return `Monster wants ${challenge.targetCount} treats!`;
  if (challenge.gameMode === "magic_blender" || challenge.skillArea === "addition") return "Put them together! How many now?";
  if (challenge.skillArea === "subtraction") return `Monster wants ${challenge.operands[1]} treats!`;
  if (challenge.skillArea === "comparison") return `Tap the ${challenge.comparison} number!`;
  if (challenge.skillArea === "ordering") return "Help them find their places!";
  return `Let's pop ${challenge.targetCount} bubbles!`;
}

function countWord(value: number): string {
  if (value < numberWords.length) return numberWords[value];
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return ones === 0 ? tensWords[tens] : `${tensWords[tens]} ${numberWords[ones]}`;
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

function CountingPlay({
  challenge,
  game,
  count,
  onCount,
  feedOne,
  isFeedMonster,
}: {
  challenge: Challenge;
  game: GameDefinition;
  count: number;
  onCount: () => void;
  feedOne: (dragged: boolean) => void;
  isFeedMonster: boolean;
}) {
  const target = challenge.targetCount ?? 1;
  const item = snackIcons[game.id];
  const remaining = target - count;
  const [selectedFruit, setSelectedFruit] = useState(false);
  const objectLimit = Math.min(target, 12);
  if (isFeedMonster) {
    return (
      <div className="feeding-area arcade-feeding">
        <div className="thought-bubble" aria-label={`${target} ${item}`}>
          {Array.from({ length: Math.min(target, 10) }, (_, index) => <span key={index}>{item}</span>)}
          {target > 10 && <strong>×{target}</strong>}
        </div>
        <div className="monster-progress" aria-live="polite">Eaten: {count} / {target}</div>
        <div className="monster-progress-dots" aria-hidden="true">
          {Array.from({ length: Math.min(target, 12) }, (_, index) => (
            <span key={index} className={index < count ? "progress-dot-filled" : ""}>●</span>
          ))}
          {target > 12 && <span>×{target}</span>}
        </div>
        <button
          className="monster"
          aria-label="Feed the monster"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => { event.preventDefault(); setSelectedFruit(false); feedOne(true); }}
          onClick={() => { if (selectedFruit) { setSelectedFruit(false); feedOne(false); } }}
        >👾<span className="monster-mouth" aria-hidden="true">◡</span></button>
        {count < target && (
          <button
            className="feed-treat"
            aria-label={`Pick up ${item}`}
            draggable
            onClick={() => setSelectedFruit(true)}
            onDragStart={(event) => event.dataTransfer.setData("text/plain", item)}
          >{item}</button>
        )}
        <span className="visually-hidden">{selectedFruit ? "Tap the monster to feed it." : "Choose a treat for the monster."}</span>
      </div>
    );
  }

  return (
    <div className={`counting-scene ${game.id}`}>
      {game.id === "shape_number_match" ? null : (
        <div className="counting-objects">
          {Array.from({ length: Math.min(remaining, objectLimit) }, (_, index) => (
            <motion.button
              key={`${count}-${index}`}
              className={`counting-object counting-object-${index % 5}`}
              aria-label={`Tap ${game.title.toLowerCase()} ${count + index + 1}`}
              onClick={() => {
                onCount();
              }}
              initial={{ scale: 0 }}
              animate={{ scale: 1, y: [0, -5, 0] }}
              transition={{ y: { repeat: Infinity, duration: 1.8 + (index % 3) * 0.2 } }}
            >{game.id === "bubble_pop_count" ? countingAnimals[(count + index) % countingAnimals.length] : item}</motion.button>
          ))}
          {remaining > objectLimit && <span className="quantity-bundle">+{remaining - objectLimit}</span>}
        </div>
      )}
      <div className="counting-scene-character" aria-hidden="true">
        {game.id === "firefly_jar" ? "🫙" : game.id === "bubble_pop_count" ? "" : ""}
      </div>
    </div>
  );
}

function AdditionPlay({
  challenge,
  game,
  onChoose,
}: {
  challenge: Challenge;
  game: GameDefinition;
  onChoose: (value: number) => void;
}) {
  return (
    <>
      <div className={`basket-combine addition-${game.theme}`}>
        {challenge.operands.map((value, index) => (
          <div className="combine-basket" key={`${value}-${index}`}>
            <div className="quantity-number">{value}</div>
            <QuantityVisual value={value} item={game.id === "dino_egg_nest" ? "🥚" : game.id === "rocket_fuel_pods" ? "⛽" : "🍎"} />
            <span className="basket-art" aria-hidden="true">{index === 0 ? game.icon : game.icon}</span>
          </div>
        ))}
        <motion.div className="magic-pot" animate={{ scale: [1, 1.05, 1] }} transition={{ repeat: Infinity, duration: 1.8 }}>
          {game.id === "train_car_connect" ? "🚃" : game.id === "rocket_fuel_pods" ? "✨" : "🪄"}
        </motion.div>
      </div>
      <AnswerChoices challenge={challenge} onChoose={onChoose} />
    </>
  );
}

function SubtractionPlay({
  challenge,
  game,
  removed,
  onRemove,
  onChoose,
}: {
  challenge: Challenge;
  game: GameDefinition;
  removed: number;
  onRemove: (dragged: boolean) => void;
  onChoose: (value: number) => void;
}) {
  const [selected, setSelected] = useState(false);
  const total = challenge.operands[0];
  const toRemove = challenge.operands[1];
  if (removed >= toRemove) {
    return (
      <div className="snack-play">
        <div className="remaining-plate">
          <QuantityVisual value={total - toRemove} item={snackIcons[game.id]} />
          <span className="question-mark" aria-hidden="true">✨</span>
        </div>
        <AnswerChoices challenge={challenge} onChoose={onChoose} />
      </div>
    );
  }
  return (
    <div className="snack-play">
      <div className="treat-plate">
        <span className="quantity-number">{total - removed}</span>
        <QuantityVisual value={Math.max(0, total - removed)} item={snackIcons[game.id]} />
      </div>
      <div className="snack-thought" aria-label={`${toRemove - removed} more`}>
        {Array.from({ length: Math.min(toRemove - removed, 10) }, (_, index) => <span key={index}>{snackIcons[game.id]}</span>)}
        {toRemove - removed > 10 && <strong>×{toRemove - removed}</strong>}
      </div>
      <div className="monster-feed-row">
        <button
          className="snack-monster"
          aria-label={`Send ${snackIcons[game.id]} away`}
          onClick={() => { if (selected) { setSelected(false); onRemove(false); } }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => { event.preventDefault(); setSelected(false); onRemove(true); }}
        >{game.id === "hungry_monster_snack" ? "👾" : game.id === "frog_pond_jump" ? "🌊" : game.id === "cookie_jar_thief" ? "🐿️" : "💥"}</button>
        <button
          className="feed-treat"
          aria-label={`Pick up ${snackIcons[game.id]}`}
          draggable
          onClick={() => setSelected(true)}
          onDragStart={(event) => event.dataTransfer.setData("text/plain", "snack")}
        >{snackIcons[game.id]}</button>
      </div>
    </div>
  );
}

function ComparisonPlay({
  challenge,
  game,
  onChoose,
}: {
  challenge: Challenge;
  game: GameDefinition;
  onChoose: (value: number) => void;
}) {
  const left = challenge.operands[0];
  const right = challenge.operands[1];
  const leftIsHeavier = left > right;
  return (
    <div className="comparison-scene">
      <div className={`seesaw ${leftIsHeavier ? "seesaw-left-heavy" : "seesaw-right-heavy"}`}>
        {challenge.operands.map((value, index) => (
          <button className="seesaw-seat" key={value} onClick={() => onChoose(value)} aria-label={`Choose ${value}`}>
            <span aria-hidden="true">{game.id === "hungry_alligator" ? "🐊" : game.id === "treasure_chest_picker" ? "🧰" : game.id === "hot_air_balloon_race" ? "🎈" : index === 0 ? "🐘" : "🐭"}</span>
            <strong>{value}</strong>
          </button>
        ))}
        <span className="seesaw-board" aria-hidden="true" />
        <span className="seesaw-base" aria-hidden="true" />
      </div>
      <p className="visually-hidden">Tap the {challenge.comparison} number.</p>
    </div>
  );
}

function MatchingPlay({
  challenge,
  placements,
  selected,
  onSelect,
  onMatch,
}: {
  challenge: Challenge;
  placements: (number | null)[];
  selected: number | null;
  onSelect: (number: number | null) => void;
  onMatch: (number: number, target: number, dragged: boolean) => void;
}) {
  const matched = new Set(placements.filter((value): value is number => value !== null));
  return (
    <div className="match-area">
      <div className="number-pieces">
        {challenge.choices.filter((value) => !matched.has(value)).map((number, index) => (
          <button
            key={number}
            className={`number-piece ${selected === number ? "number-selected" : ""}`}
            draggable
            aria-label={`Number ${number}`}
            onClick={() => onSelect(number)}
            onDragStart={(event) => event.dataTransfer.setData("text/plain", String(number))}
          >{number}</button>
        ))}
      </div>
      <div className="number-targets">
        {challenge.expectedOrder?.map((number, index) => (
          <button
            key={`${number}-${index}`}
            className={`number-target ${matched.has(number) ? "target-matched" : ""}`}
            aria-label={`Shape ${shapeIcons[index % shapeIcons.length]}`}
            onClick={() => selected !== null && onMatch(selected, number, false)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => { event.preventDefault(); onMatch(Number(event.dataTransfer.getData("text/plain")), number, true); }}
          >
            {matched.has(number) ? number : <span aria-hidden="true">{shapeIcons[index % shapeIcons.length]}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function OrderingPlay({
  challenge,
  game,
  placements,
  selected,
  onSelect,
  onPlace,
}: {
  challenge: Challenge;
  game: GameDefinition;
  placements: (number | null)[];
  selected: number | null;
  onSelect: (number: number | null) => void;
  onPlace: (number: number, slot: number, dragged: boolean) => void;
}) {
  const placed = placements.filter((value): value is number => value !== null);
  return (
    <div className={`ordering-play ${game.id}`}>
      <div className="order-scene" aria-hidden="true">
        <span>{game.icon}</span>
        <span className="order-direction">{game.id === "rocket_stairs" || game.id === "caterpillar_body_builder" ? "⬆️" : "⬇️"}</span>
      </div>
      <div className="order-tokens">
        {challenge.choices.filter((value) => !placed.includes(value)).map((value) => (
          <button
            key={value}
            className={`number-piece ${selected === value ? "number-selected" : ""}`}
            draggable
            aria-label={`Number ${value}`}
            onClick={() => onSelect(value)}
            onDragStart={(event) => event.dataTransfer.setData("text/plain", String(value))}
          >{value}</button>
        ))}
      </div>
      <div className="order-slots">
        {challenge.expectedOrder?.map((_, index) => (
          <button
            key={index}
            className={`order-slot ${placements[index] !== null && placements[index] !== undefined ? "order-slot-filled" : ""}`}
            aria-label="Place a number here"
            onClick={() => selected !== null && onPlace(selected, index, false)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => { event.preventDefault(); onPlace(Number(event.dataTransfer.getData("text/plain")), index, true); }}
          >{placements[index] ?? <span aria-hidden="true">✧</span>}</button>
        ))}
      </div>
    </div>
  );
}

function AnswerChoices({ challenge, onChoose }: { challenge: Challenge; onChoose: (value: number) => void }) {
  return (
    <div className="answer-choices">
      {challenge.choices.map((value) => (
        <button className="answer-token" key={value} onClick={() => onChoose(value)} aria-label={`Choose ${value}`}>
          <strong>{value}</strong><span aria-hidden="true">✨</span>
        </button>
      ))}
    </div>
  );
}

function QuantityVisual({ value, item }: { value: number; item: string }) {
  const bundles = Math.floor(value / 10);
  const singles = value % 10;
  return (
    <span className="quantity-visual" aria-hidden="true">
      {Array.from({ length: Math.min(bundles, 9) }, (_, index) => (
        <span className="quantity-bundle" key={`bundle-${index}`}>10 {item}</span>
      ))}
      {bundles > 9 && <span className="quantity-bundle">×{bundles}</span>}
      {Array.from({ length: singles }, (_, index) => <span className="quantity-single" key={`single-${index}`}>{item}</span>)}
      {value === 0 && <span className="quantity-zero">0</span>}
    </span>
  );
}
