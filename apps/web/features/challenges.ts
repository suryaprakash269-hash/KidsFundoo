export type DifficultyLevel = "low" | "medium" | "high";
export type PhaseTwoMode = "addition" | "subtraction" | "big_small" | "ascending" | "descending";
export type GameMode = "bubbles" | "monster" | "matching" | PhaseTwoMode;

export type Challenge = {
  gameMode: PhaseTwoMode;
  difficultyLevel: DifficultyLevel;
  operands: number[];
  answer?: number;
  choices: number[];
  expectedOrder?: number[];
  comparison?: "bigger" | "smaller";
};

export const difficultyLevels: DifficultyLevel[] = ["low", "medium", "high"];

export const difficultyLabels: Record<DifficultyLevel, string> = {
  low: "Little numbers",
  medium: "Growing numbers",
  high: "Big numbers",
};

const tierBounds: Record<DifficultyLevel, [number, number]> = {
  low: [1, 9],
  medium: [10, 20],
  high: [10, 99],
};

function randomInt(min: number, max: number, random: () => number): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

function shuffle<T>(values: T[], random: () => number): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(0, index, random);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function makeChoices(answer: number, level: DifficultyLevel, random: () => number): number[] {
  const [min, max] = tierBounds[level];
  const candidates = new Set<number>([answer]);
  while (candidates.size < 4) {
    candidates.add(randomInt(min, max, random));
  }
  return shuffle([...candidates], random);
}

export function generateChallenge(
  gameMode: PhaseTwoMode,
  difficultyLevel: DifficultyLevel,
  random: () => number = Math.random,
): Challenge {
  const [min, max] = tierBounds[difficultyLevel];
  let challenge: Challenge;

  if (gameMode === "addition") {
    let first: number;
    let second: number;
    if (difficultyLevel === "low") {
      first = randomInt(1, 7, random);
      second = randomInt(1, 9 - first, random);
    } else if (difficultyLevel === "medium") {
      first = randomInt(1, 9, random);
      second = randomInt(Math.max(1, 10 - first), 20 - first, random);
    } else {
      first = randomInt(10, 48, random);
      second = randomInt(10, 99 - first, random);
    }
    const answer = first + second;
    challenge = {
      gameMode,
      difficultyLevel,
      operands: [first, second],
      answer,
      choices: makeChoices(answer, difficultyLevel, random),
    };
  } else if (gameMode === "subtraction") {
    const starting = randomInt(min, max, random);
    const removed = randomInt(1, Math.min(starting, 9), random);
    const answer = starting - removed;
    challenge = {
      gameMode,
      difficultyLevel,
      operands: [starting, removed],
      answer,
      choices: makeChoices(answer, difficultyLevel, random),
    };
  } else if (gameMode === "big_small") {
    const first = randomInt(min, max, random);
    let second = randomInt(min, max, random);
    while (second === first) second = randomInt(min, max, random);
    const comparison = random() < 0.5 ? "bigger" : "smaller";
    const answer = comparison === "bigger" ? Math.max(first, second) : Math.min(first, second);
    challenge = {
      gameMode,
      difficultyLevel,
      operands: shuffle([first, second], random),
      answer,
      choices: [first, second],
      comparison,
    };
  } else {
    const count = randomInt(3, 4, random);
    const values = new Set<number>();
    while (values.size < count) values.add(randomInt(min, max, random));
    const operands = shuffle([...values], random);
    const expectedOrder = [...operands].sort((a, b) => a - b);
    if (gameMode === "descending") expectedOrder.reverse();
    challenge = {
      gameMode,
      difficultyLevel,
      operands,
      choices: [...operands],
      expectedOrder,
    };
  }

  validateChallenge(challenge);
  return challenge;
}

export function validateChallenge(challenge: Challenge): void {
  if (!difficultyLevels.includes(challenge.difficultyLevel)) {
    throw new Error("Unsupported difficulty level.");
  }
  if (challenge.operands.length < 2 || challenge.operands.length > 4) {
    throw new Error("A challenge must contain between two and four operands.");
  }
  for (const value of [...challenge.operands, ...challenge.choices]) {
    if (!Number.isInteger(value) || value < 0 || value > 99) {
      throw new Error("Challenge values must be integers from 0 to 99.");
    }
  }
  if (new Set(challenge.choices).size !== challenge.choices.length) {
    throw new Error("Challenge choices must be unique.");
  }
  if (challenge.answer !== undefined && !challenge.choices.includes(challenge.answer)) {
    throw new Error("The correct answer must be one of the available choices.");
  }

  if (challenge.gameMode === "addition") {
    const [first, second] = challenge.operands;
    if (challenge.operands.length !== 2 || first + second > 99 || challenge.answer !== first + second) {
      throw new Error("Addition challenge is outside the supported range.");
    }
  } else if (challenge.gameMode === "subtraction") {
    const [starting, removed] = challenge.operands;
    if (
      challenge.operands.length !== 2 ||
      removed > starting ||
      challenge.answer !== starting - removed
    ) {
      throw new Error("Subtraction challenge must have a non-negative remainder.");
    }
  } else if (challenge.gameMode === "big_small") {
    if (
      challenge.operands.length !== 2 ||
      challenge.operands[0] === challenge.operands[1] ||
      !challenge.operands.includes(challenge.answer ?? -1)
    ) {
      throw new Error("Comparison challenge needs two distinct choices.");
    }
  } else {
    if (
      challenge.operands.length < 3 ||
      new Set(challenge.operands).size !== challenge.operands.length ||
      challenge.expectedOrder?.length !== challenge.operands.length ||
      challenge.expectedOrder.some((value) => !challenge.operands.includes(value))
    ) {
      throw new Error("Ordering challenge values must be unique and complete.");
    }
    const ordered = [...challenge.operands].sort((a, b) => a - b);
    if (challenge.gameMode === "descending") ordered.reverse();
    if (ordered.some((value, index) => value !== challenge.expectedOrder?.[index])) {
      throw new Error("Ordering challenge does not match its mode.");
    }
  }
  if (challenge.answer !== undefined && (!Number.isInteger(challenge.answer) || challenge.answer < 0 || challenge.answer > 99)) {
    throw new Error("Challenge answers must be integers from 0 to 99.");
  }
}

export type RoundResult = { accuracy: number; difficultyLevel: DifficultyLevel };

export function recommendDifficulty(
  current: DifficultyLevel,
  recentRounds: RoundResult[],
): DifficultyLevel {
  const recent = recentRounds.slice(-3);
  let strongStreak = 0;
  for (const round of [...recent].reverse()) {
    if (round.difficultyLevel !== current || round.accuracy < 0.8) break;
    strongStreak += 1;
  }
  if (strongStreak >= 3) {
    return difficultyLevels[Math.min(difficultyLevels.indexOf(current) + 1, difficultyLevels.length - 1)];
  }

  const lastTwo = recentRounds.slice(-2);
  if (
    lastTwo.length === 2 &&
    lastTwo.every((round) => round.difficultyLevel === current && round.accuracy < 0.5)
  ) {
    return difficultyLevels[Math.max(difficultyLevels.indexOf(current) - 1, 0)];
  }
  return current;
}
