export type DifficultyLevel = "small" | "medium" | "difficult" | "hard";
export type SkillArea = "counting" | "addition" | "subtraction" | "comparison" | "ordering";
export type GameMode =
  | "bubble_pop_count"
  | "feed_monster"
  | "shape_number_match"
  | "firefly_jar"
  | "magic_blender"
  | "train_car_connect"
  | "rocket_fuel_pods"
  | "dino_egg_nest"
  | "hungry_monster_snack"
  | "balloon_pop_away"
  | "frog_pond_jump"
  | "cookie_jar_thief"
  | "jungle_seesaw"
  | "hot_air_balloon_race"
  | "treasure_chest_picker"
  | "hungry_alligator"
  | "rocket_stairs"
  | "rainbow_slide"
  | "caterpillar_body_builder"
  | "cloud_ladder_drop";
export type GameCategory = "counting" | "adding" | "taking_away" | "comparing" | "number_trails";

export type DifficultyConfig = {
  level: DifficultyLevel;
  age: number;
  minValue: number;
  maxValue: number;
  minChoices: number;
  maxChoices: number;
  maxAdditionTotal: number;
  visual: "individual" | "countable" | "bundled";
};

export type GameDefinition = {
  id: GameMode;
  title: string;
  icon: string;
  category: GameCategory;
  skillArea: SkillArea;
  color: string;
  theme: string;
};

export type Challenge = {
  gameMode: GameMode;
  difficultyLevel: DifficultyLevel;
  skillArea: SkillArea;
  operands: number[];
  targetCount?: number;
  answer?: number;
  choices: number[];
  expectedOrder?: number[];
  comparison?: "bigger" | "smaller";
};

export const difficultyLevels: DifficultyLevel[] = ["small", "medium", "difficult", "hard"];

export const difficultyConfig: Record<DifficultyLevel, DifficultyConfig> = {
  small: {
    level: "small",
    age: 2,
    minValue: 1,
    maxValue: 5,
    minChoices: 2,
    maxChoices: 3,
    maxAdditionTotal: 5,
    visual: "individual",
  },
  medium: {
    level: "medium",
    age: 3,
    minValue: 1,
    maxValue: 9,
    minChoices: 3,
    maxChoices: 3,
    maxAdditionTotal: 9,
    visual: "countable",
  },
  difficult: {
    level: "difficult",
    age: 4,
    minValue: 1,
    maxValue: 20,
    minChoices: 3,
    maxChoices: 4,
    maxAdditionTotal: 20,
    visual: "bundled",
  },
  hard: {
    level: "hard",
    age: 5,
    minValue: 10,
    maxValue: 99,
    minChoices: 4,
    maxChoices: 4,
    maxAdditionTotal: 99,
    visual: "bundled",
  },
};

export const gameCatalog: GameDefinition[] = [
  { id: "bubble_pop_count", title: "Bubble Pop Count", icon: "🫧", category: "counting", skillArea: "counting", color: "from-sky-300 to-blue-400", theme: "bubbles" },
  { id: "feed_monster", title: "Feed the Monster", icon: "🍓", category: "counting", skillArea: "counting", color: "from-amber-200 to-orange-300", theme: "monster" },
  { id: "shape_number_match", title: "Shape & Number Match", icon: "🔢", category: "counting", skillArea: "counting", color: "from-violet-300 to-fuchsia-400", theme: "shapes" },
  { id: "firefly_jar", title: "Firefly Jar", icon: "✨", category: "counting", skillArea: "counting", color: "from-yellow-200 to-amber-300", theme: "fireflies" },
  { id: "magic_blender", title: "Magic Blender", icon: "🪄", category: "adding", skillArea: "addition", color: "from-fuchsia-200 to-pink-300", theme: "blender" },
  { id: "train_car_connect", title: "Train Car Connect", icon: "🚂", category: "adding", skillArea: "addition", color: "from-sky-200 to-cyan-300", theme: "train" },
  { id: "rocket_fuel_pods", title: "Rocket Fuel Pods", icon: "🚀", category: "adding", skillArea: "addition", color: "from-indigo-200 to-sky-300", theme: "fuel" },
  { id: "dino_egg_nest", title: "Dino Egg Nest", icon: "🦕", category: "adding", skillArea: "addition", color: "from-lime-200 to-emerald-300", theme: "dino" },
  { id: "hungry_monster_snack", title: "Hungry Monster Snack", icon: "👾", category: "taking_away", skillArea: "subtraction", color: "from-orange-200 to-rose-300", theme: "snack" },
  { id: "balloon_pop_away", title: "Balloon Pop Away", icon: "🎈", category: "taking_away", skillArea: "subtraction", color: "from-rose-200 to-pink-300", theme: "balloons" },
  { id: "frog_pond_jump", title: "Frog Pond Jump", icon: "🐸", category: "taking_away", skillArea: "subtraction", color: "from-green-200 to-teal-300", theme: "frogs" },
  { id: "cookie_jar_thief", title: "Cookie Jar Thief", icon: "🐿️", category: "taking_away", skillArea: "subtraction", color: "from-yellow-200 to-orange-300", theme: "cookies" },
  { id: "jungle_seesaw", title: "Jungle Seesaw", icon: "🛝", category: "comparing", skillArea: "comparison", color: "from-lime-200 to-emerald-300", theme: "seesaw" },
  { id: "hot_air_balloon_race", title: "Hot Air Balloon Race", icon: "🎈", category: "comparing", skillArea: "comparison", color: "from-cyan-200 to-blue-300", theme: "race" },
  { id: "treasure_chest_picker", title: "Treasure Chest Picker", icon: "🧰", category: "comparing", skillArea: "comparison", color: "from-amber-200 to-yellow-300", theme: "treasure" },
  { id: "hungry_alligator", title: "Hungry Alligator", icon: "🐊", category: "comparing", skillArea: "comparison", color: "from-emerald-200 to-lime-300", theme: "alligator" },
  { id: "rocket_stairs", title: "Climb the Rocket Stairs", icon: "🚀", category: "number_trails", skillArea: "ordering", color: "from-indigo-200 to-sky-300", theme: "stairs" },
  { id: "rainbow_slide", title: "Rainbow Water Slide", icon: "🌈", category: "number_trails", skillArea: "ordering", color: "from-pink-200 to-purple-300", theme: "slide" },
  { id: "caterpillar_body_builder", title: "Caterpillar Body Builder", icon: "🐛", category: "number_trails", skillArea: "ordering", color: "from-lime-200 to-green-300", theme: "caterpillar" },
  { id: "cloud_ladder_drop", title: "Cloud Ladder Drop", icon: "☁️", category: "number_trails", skillArea: "ordering", color: "from-sky-200 to-violet-300", theme: "clouds" },
];

export const categoryLabels: Record<GameCategory, string> = {
  counting: "Pop & Count",
  adding: "Mix & Make",
  taking_away: "Snack Time",
  comparing: "Jungle Friends",
  number_trails: "Sky Trails",
};

const additionModes = new Set<GameMode>([
  "magic_blender",
  "train_car_connect",
  "rocket_fuel_pods",
  "dino_egg_nest",
]);
const subtractionModes = new Set<GameMode>([
  "hungry_monster_snack",
  "balloon_pop_away",
  "frog_pond_jump",
  "cookie_jar_thief",
]);
const comparisonModes = new Set<GameMode>([
  "jungle_seesaw",
  "hot_air_balloon_race",
  "treasure_chest_picker",
  "hungry_alligator",
]);
const orderingModes = new Set<GameMode>([
  "rocket_stairs",
  "rainbow_slide",
  "caterpillar_body_builder",
  "cloud_ladder_drop",
]);
const matchingModes = new Set<GameMode>(["shape_number_match"]);
const countModes = new Set<GameMode>(["bubble_pop_count", "feed_monster", "firefly_jar"]);

function randomInt(min: number, max: number, random: () => number): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

export function fisherYates<T>(values: readonly T[], random: () => number = Math.random): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(0, index, random);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function drawDistinct(
  count: number,
  min: number,
  max: number,
  random: () => number,
): number[] {
  const available = Array.from({ length: max - min + 1 }, (_, index) => min + index);
  return fisherYates(available, random).slice(0, count);
}

function makeChoices(
  answer: number,
  config: DifficultyConfig,
  random: () => number,
): number[] {
  const count = randomInt(config.minChoices, config.maxChoices, random);
  const result = new Set<number>([answer]);
  const tierValues = drawDistinct(config.maxValue - config.minValue + 1, config.minValue, config.maxValue, random);
  for (const value of fisherYates(tierValues, random)) {
    if (result.size >= count) break;
    result.add(value);
  }
  for (const value of drawDistinct(100, 0, 99, random)) {
    if (result.size >= count) break;
    result.add(value);
  }
  return fisherYates([...result], random);
}

export function generateChallenge(
  gameMode: GameMode,
  difficultyLevel: DifficultyLevel,
  random: () => number = Math.random,
  previousSequence?: readonly number[],
): Challenge {
  const config = difficultyConfig[difficultyLevel];
  const definition = gameCatalog.find((game) => game.id === gameMode);
  if (!definition) throw new Error(`Unknown game mode: ${gameMode}`);
  let challenge: Challenge;

  if (countModes.has(gameMode)) {
    const targetCount = randomInt(config.minValue, config.maxValue, random);
    challenge = {
      gameMode,
      difficultyLevel,
      skillArea: "counting",
      operands: [targetCount],
      targetCount,
      choices: [],
    };
  } else if (matchingModes.has(gameMode)) {
    const matchCount = randomInt(config.minChoices, config.maxChoices, random);
    const values = drawDistinct(matchCount, config.minValue, config.maxValue, random);
    let displayOrder = fisherYates(values, random);
    if (
      previousSequence &&
      displayOrder.length === previousSequence.length &&
      displayOrder.every((value, index) => value === previousSequence[index])
    ) {
      displayOrder = [...displayOrder.slice(1), displayOrder[0]];
    }
    const expectedOrder = fisherYates(values, random);
    challenge = {
      gameMode,
      difficultyLevel,
      skillArea: "counting",
      operands: values,
      choices: displayOrder,
      expectedOrder,
    };
  } else if (additionModes.has(gameMode)) {
    const cap = config.maxAdditionTotal;
    const firstMin = difficultyLevel === "hard" ? 10 : 1;
    const secondMin = difficultyLevel === "hard" ? 10 : 1;
    const firstMax = Math.min(config.maxValue, cap - secondMin);
    const first = randomInt(firstMin, Math.max(firstMin, firstMax), random);
    const second = randomInt(secondMin, Math.min(config.maxValue, cap - first), random);
    const answer = first + second;
    challenge = {
      gameMode,
      difficultyLevel,
      skillArea: "addition",
      operands: [first, second],
      answer,
      choices: makeChoices(answer, config, random),
    };
  } else if (subtractionModes.has(gameMode)) {
    const starting = randomInt(config.minValue, config.maxValue, random);
    const removed = randomInt(1, Math.min(9, starting), random);
    const answer = starting - removed;
    challenge = {
      gameMode,
      difficultyLevel,
      skillArea: "subtraction",
      operands: [starting, removed],
      answer,
      choices: makeChoices(answer, config, random),
    };
  } else if (comparisonModes.has(gameMode)) {
    const [first, second] = drawDistinct(2, config.minValue, config.maxValue, random);
    const comparison = random() < 0.5 ? "bigger" : "smaller";
    challenge = {
      gameMode,
      difficultyLevel,
      skillArea: "comparison",
      operands: fisherYates([first, second], random),
      answer: comparison === "bigger" ? Math.max(first, second) : Math.min(first, second),
      choices: [first, second],
      comparison,
    };
  } else if (orderingModes.has(gameMode)) {
    const itemCount = randomInt(3, Math.min(4, config.maxChoices), random);
    const operands = fisherYates(
      drawDistinct(itemCount, config.minValue, config.maxValue, random),
      random,
    );
    const expectedOrder = [...operands].sort((a, b) => a - b);
    if (gameMode === "rainbow_slide" || gameMode === "cloud_ladder_drop") expectedOrder.reverse();
    challenge = {
      gameMode,
      difficultyLevel,
      skillArea: "ordering",
      operands,
      choices: fisherYates(operands, random),
      expectedOrder,
    };
  } else {
    throw new Error(`No challenge generator for game mode: ${gameMode}`);
  }

  validateChallenge(challenge);
  return challenge;
}

export function validateChallenge(challenge: Challenge): void {
  const config = difficultyConfig[challenge.difficultyLevel];
  if (!config || !gameCatalog.some((game) => game.id === challenge.gameMode)) {
    throw new Error("Unsupported game or difficulty.");
  }
  for (const value of [...challenge.operands, ...challenge.choices]) {
    if (!Number.isInteger(value) || value < 0 || value > 99) {
      throw new Error("Challenge values must be integers from 0 to 99.");
    }
  }
  if (
    challenge.answer !== undefined &&
    (!Number.isInteger(challenge.answer) || challenge.answer < 0 || challenge.answer > 99)
  ) {
    throw new Error("Challenge answers must be integers from 0 to 99.");
  }
  if (challenge.targetCount !== undefined && (
    !Number.isInteger(challenge.targetCount) ||
    challenge.targetCount < config.minValue ||
    challenge.targetCount > config.maxValue
  )) {
    throw new Error("Counting target is outside the selected difficulty.");
  }
  if (new Set(challenge.choices).size !== challenge.choices.length) {
    throw new Error("Challenge choices must be unique.");
  }
  if (challenge.answer !== undefined && !challenge.choices.includes(challenge.answer)) {
    throw new Error("The correct answer must be one of the available choices.");
  }
  if (challenge.gameMode === "shape_number_match") {
    if (
      challenge.operands.length < config.minChoices ||
      challenge.operands.length > config.maxChoices ||
      new Set(challenge.operands).size !== challenge.operands.length ||
      challenge.choices.length !== challenge.operands.length ||
      challenge.expectedOrder?.length !== challenge.operands.length ||
      challenge.choices.some((value) => !challenge.operands.includes(value)) ||
      challenge.expectedOrder.some((value) => !challenge.operands.includes(value))
    ) {
      throw new Error("Matching pieces and silhouettes must be a unique, complete set.");
    }
    return;
  }
  if (additionModes.has(challenge.gameMode)) {
    const [first, second] = challenge.operands;
    if (
      challenge.operands.length !== 2 ||
      first < config.minValue ||
      first > config.maxValue ||
      second < config.minValue ||
      second > config.maxValue ||
      first + second > config.maxAdditionTotal ||
      first + second > 99 ||
      challenge.answer !== first + second
    ) {
      throw new Error("Addition challenge exceeds the selected difficulty.");
    }
    return;
  }
  if (subtractionModes.has(challenge.gameMode)) {
    const [starting, removed] = challenge.operands;
    if (
      challenge.operands.length !== 2 ||
      starting < config.minValue ||
      starting > config.maxValue ||
      removed < 0 ||
      removed > starting ||
      challenge.answer !== starting - removed
    ) {
      throw new Error("Subtraction challenge must have a non-negative remainder.");
    }
    return;
  }
  if (comparisonModes.has(challenge.gameMode)) {
    const [first, second] = challenge.operands;
    const correctAnswer =
      challenge.comparison === "bigger" ? Math.max(first, second) : Math.min(first, second);
    if (
      challenge.operands.length !== 2 ||
      first === second ||
      first < config.minValue ||
      second < config.minValue ||
      first > config.maxValue ||
      second > config.maxValue ||
      challenge.answer !== correctAnswer
    ) {
      throw new Error("Comparison challenge needs distinct in-tier values and a matching answer.");
    }
    return;
  }
  if (orderingModes.has(challenge.gameMode)) {
    if (
      challenge.operands.length < 3 ||
      challenge.operands.length > Math.min(4, config.maxChoices) ||
      new Set(challenge.operands).size !== challenge.operands.length ||
      challenge.operands.some((value) => value < config.minValue || value > config.maxValue) ||
      challenge.expectedOrder?.length !== challenge.operands.length ||
      challenge.expectedOrder.some((value) => !challenge.operands.includes(value))
    ) {
      throw new Error("Ordering challenge values must be unique and in-tier.");
    }
    const expected = [...challenge.operands].sort((a, b) => a - b);
    if (challenge.gameMode === "rainbow_slide" || challenge.gameMode === "cloud_ladder_drop") {
      expected.reverse();
    }
    if (expected.some((value, index) => value !== challenge.expectedOrder?.[index])) {
      throw new Error("Ordering challenge does not match its game direction.");
    }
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
  const currentIndex = difficultyLevels.indexOf(current);
  if (strongStreak >= 3) {
    return difficultyLevels[Math.min(currentIndex + 1, difficultyLevels.length - 1)];
  }

  const lastTwo = recentRounds.slice(-2);
  if (
    lastTwo.length === 2 &&
    lastTwo.every((round) => round.difficultyLevel === current && round.accuracy < 0.5)
  ) {
    return difficultyLevels[Math.max(currentIndex - 1, 0)];
  }
  return current;
}
