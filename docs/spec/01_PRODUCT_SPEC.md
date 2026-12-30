# Product Specification

## Purpose

KidsFundoo is a playful, browser-based experience that helps children ages 2–5 become familiar with numbers and quantities through interaction. The child plays; the product does not teach through lessons.

## Audience and experience principles

- **Primary audience:** toddlers and early learners who may not read.
- **Secondary audience:** parents and caregivers who configure basic play preferences.
- **Play first:** communicate through animation, sound, visual cues, and cause and effect. Do not show lessons, tutorials, flashcards, text-heavy instructions, or written arithmetic such as `2 + 3 = 5`.
- **Toddler-proof controls:** interactive targets are at least 80 × 80 CSS pixels, with clear spacing and high-contrast colors. Core play must not depend on reading or precise gestures.
- **Immediate, kind feedback:** successful actions produce joyful animation and sound. Misses and abandoned actions are handled gently; never punish, shame, or create a dead end.
- **Accessible and resilient:** provide a mute option and reduced-motion behavior. Games remain usable if audio is unavailable or blocked by the browser.
- **Privacy by default:** collect only pseudonymous gameplay signals needed for the MVP. Do not record a child's voice, request a child's name, or expose external links in child play.

## MVP scope: Phase 1

### 1. Bubble Pop & Count (1–10)

1. The child sees a field of floating, large, tappable bubbles containing friendly animals or objects.
2. Tapping a bubble pops it and triggers an animation, a playful sound, and a spoken count word (for example, “One!”).
3. Counting is short and positive. The experience does not require the child to answer a question or follow written directions.
4. When the round ends, the child receives a celebration and can replay or move to another game without a text-based dead end.

### 2. Feed the Monster (quantity and addition intuition)

1. A friendly monster shows a visual thought bubble with a requested fruit and quantity; a brief voice prompt may reinforce it.
2. Large draggable fruit items are available. Dragging a fruit to the monster's mouth, or tapping it and then the mouth as a fallback, feeds the monster.
3. Each accepted fruit triggers chewing and a happy reaction. The request is represented visually and audibly, not as an equation or written instruction.
4. Completion celebrates the play and offers another round. Incorrect or missed drops receive a gentle cue and remain recoverable.

### 3. Shape & Number Matching

1. The child sees glowing, draggable number shapes and matching silhouette cutouts.
2. Dropping a number near its matching silhouette snaps it into place with forgiving magnetic behavior.
3. A correct match triggers particles, animation, and a celebratory sound. An unmatched piece returns gently and can be tried again.
4. The round ends with a celebration and an easy replay or game-change path.

## Shared play loop and navigation

- Entry lands in a simple game-selection view using large illustrated choices and optional spoken labels.
- Each game follows **notice → act → immediate feedback → continue or celebrate**.
- A persistent, oversized home/back control prevents getting stuck. Leaving play for parent-only areas invokes the parental gate.
- The MVP has no login, account creation, profile creation/maintenance, ads, purchases, social features, or ungated outbound navigation.
- Play is anonymous and session-scoped. Basic preferences such as sound and motion may be stored locally on the device; they are not tied to a server-side child profile.
- Audio must be initiated or resumed in response to a user gesture where required by browser autoplay rules. Provide mute and visual equivalents for audio feedback.

## Parental gate and parent area

- Any route to settings or external destinations must pass through a parent-only gate; child gameplay contains no directly accessible external links. The MVP does not provide server-backed telemetry summaries.
- The gate must be meaningfully harder for a toddler than the play controls (for example, a press-and-hold followed by an adult confirmation). It is a UX barrier, not proof of identity or authorization.
- Local parent settings may include sound and motion preferences. Parent-facing copy may use ordinary text; child-facing play must continue to follow the no-teaching-concepts rule.
- Do not expose sensitive profile or telemetry data solely because the UI gate was passed. Any authenticated parent account or server-side authorization requirements must be decided before exposing real child data.

## Success criteria

- All three MVP games can be completed and replayed without reading.
- Core touch targets meet the 80 × 80 CSS pixel minimum.
- Every action has clear visual feedback; sound is supplemental and can be muted.
- No child-facing screen contains a lesson, abstract arithmetic formula, or ungated external link.
- Failed drops, missed taps, and unavailable audio do not block progress or strand the child.
- Gameplay telemetry is pseudonymous, event-based, and excludes direct identifiers and audio recordings.

## Explicitly out of scope for Phase 1

Production AI/ML models, speech recording or recognition, login, child profiles/profile maintenance, advertising, payments, social features, and parent analytics beyond the anonymous telemetry hook described in the architecture specification.

## Phase 2: Expanded Math Play Modes & Difficulty Scale (0–99)

Phase 2 builds on the three Phase 1 games with five new ways to play, designed for a 4-year-old learner. The experience remains play-only: children see objects, number tokens, and reactions rather than lessons, written arithmetic, or classroom vocabulary. Internal mode names and parent-only settings do not appear as child-facing teaching labels.

### Global number and interaction rules

- Every generated or displayed game value, operand, answer, number token, and choice is an integer from **0 through 99 inclusive**. Values are never negative and never have three digits. Enforce this in both client generation and API validation.
- Each mode's active difficulty constrains generated challenges as specified below. A subtraction result may be zero; it remains inside the global 0–99 bound.
- Keep all child-facing touch and drag targets at least 80 × 80 CSS pixels. Provide forgiving drag targets and a tap-based alternative where dragging is difficult.
- Use visual quantities, grouped bundles, relative size/weight, voice, and immediate animated feedback. Do not render equations (for example, `3 + 4`), lesson text, or child-facing labels such as “Addition,” “Subtraction,” “Ascending,” “Descending,” or “Greater Than.”
- A miss is recoverable and encouraging. Every round offers a clear replay or game-change path.

### Parent-selected and adaptive difficulty

Inside the existing parent gate, a caregiver can select a starting level or enable adaptive progression. Level labels and settings are parent-facing only; the current level is also represented to the child by the size/grouping of the visual challenge.

| Level | Range and presentation |
| --- | --- |
| 1 — Low | Single-digit challenge values 1–9, paired with countable objects and digit tokens. A valid subtraction answer may be 0. |
| 2 — Medium | Bridge challenge values 10–20, shown with grouped visual bundles and digit tokens. |
| 3 — High | Two-digit challenge values 10–99, shown with grouped bundles and size/weight cues and optional voice prompts. |

Adaptive play may move one level at a time using recent, session-scoped accuracy signals: promote after a sustained strong streak, demote gently after repeated difficulty, and otherwise keep the current level. Never exceed the active tier or global ceiling. Parent-selected starting level and adaptive on/off preference remain local to the device; Phase 2 does not add login or server-side profiles.

### Five additional play modes

1. **Magic Toy Blender / Basket Combine** (`addition` internally): two baskets show countable objects or bundles that tumble into a glowing pot. The child chooses the matching number from large floating number tokens. Voice may say “Put them together! How many now?” Never show an arithmetic expression. Generated addends are non-negative and their sum is at most 99; challenges are chosen to fit the selected tier.
2. **Hungry Monster Snack** (`subtraction` internally): a friendly monster starts with a plate of treats; the child feeds the requested amount and chooses how many remain. Use individual objects for low challenges and grouped bundles for larger quantities. The generated starting amount, removed amount, and remainder satisfy `0 ≤ removed ≤ starting ≤ 99` and `remainder = starting − removed`.
3. **Jungle Seesaw** (`big_small` internally): two characters hold different number tokens on a seesaw that tilts toward the larger quantity. A voice prompt invites the child to pick the visually larger or smaller amount. Values are distinct and in the selected tier, with visual size/weight cues.
4. **Climb the Rocket Stairs** (`ascending` internally): place 3–4 scattered number tokens on large steps in increasing order, from the smallest at the bottom to the largest at the top. A completed round animates a character up to the rocket. Do not show the internal mode name or ordering terminology to the child.
5. **Rainbow Water Slide** (`descending` internally): place 3–4 number tokens from largest at the top to smallest at the bottom. A completed round sends a character down the slide through cheering stars. Do not show the internal mode name or ordering terminology to the child.

The home screen offers these five modes alongside Bubble Pop & Count, Feed the Monster, and Shape & Number Matching. Existing Phase 1 play remains available and retains its current behavior; Phase 2 difficulty controls affect the new modes.

### Phase 2 success criteria

- All eight modes are reachable from the home screen; all five new modes can be replayed without reading.
- Automated generators and the API reject any game value outside integer range 0–99; arithmetic and ordering invariants hold for every generated challenge.
- Parent gate settings select a starting level or adaptive behavior without introducing a login/profile workflow.
- New telemetry identifies mode, selected difficulty, operands, and attempt duration while excluding direct identifiers and free-form child data.
- Child-facing screens continue to avoid equations and classroom terminology and retain large targets, audio feedback, and recoverable rounds.

## Phase 3: Gameplay Fixes, Age/Difficulty Matrix, Stats & 20 Mini-Games

Phase 3 corrects three existing game issues, replaces the three-level selector with one caregiver-selected four-tier age/difficulty setting, adds an anonymous-session parent scorecard, and grows the arcade to 20 reusable, single-screen mini-games. No login, child profile, or profile maintenance is added. Age labels are parent-selected play guidance, not a verified age or stored identity.

### Gameplay fixes

- **Feed the Monster:** show a large live `Eaten / Target` counter beside the monster, plus a visible row of target slots that fill as fruit is eaten. After each successful feed, speak the count so far and how many are left (for example, “Two! Three more to go!”). Count updates only for a successful drop/tap; an incorrect fruit remains recoverable.
- **Shape & Number Match:** generate a fresh shuffled subset and layout from the selected tier for each round. Use Fisher–Yates shuffling; do not repeat the exact same ordered number sequence in consecutive rounds. Keep number pieces and silhouette targets paired correctly while they are shuffled.
- **Magic Blender:** use the global tier rules. Small and Medium generate single-digit addends and totals (Small total at most 5; Medium total at most 9). Difficult can use values through 20 and Hard can use two-digit values through 99. Never allow the sum beyond that tier's cap or the global 99 ceiling.

### Unified age/difficulty selector

Caregivers select one global setting in the existing parent-gated settings area. It applies to all 20 games, including number ranges, object/bundle counts, and answer-choice counts. The selected tier and adaptive on/off preference remain local to the device; no child age or profile is sent to the API.

| Parent setting | Suggested age | Ordinary challenge values | Choices | Addition total cap | Play presentation |
| --- | --- | --- | --- | --- | --- |
| Small | Age 2 | 1–5 | 2–3 | 5 | Individual objects, large digits, very small sets |
| Medium | Age 3 | 1–9 (below 10) | 3 | 9 | Countable objects and digits |
| Difficult | Age 4 | 1–20 | 3–4 | 20 | Countable objects, grouped tens, and digits |
| Hard | Age 5 | 10–99 | 4 | 99 | Two-digit quantities shown with grouped bundles and visual scale/weight |

Every operand, generated choice, displayed game number, and answer is an integer from 0 through 99; no negative or three-digit value is allowed. Ordinary generated challenge values follow the selected tier. A derived subtraction remainder may be zero or below the Hard operand floor, but cannot be negative. All addition results respect both the tier's total cap and the global ceiling. Misses, retries, and unavailable audio never block a round.

### 20-game mini-arcade

All games use the selected tier, the shared number validator, oversized 80 × 80 CSS-pixel minimum interactive targets, joyful audio/animation, and immediate recoverable feedback. Category and operation labels below are for parent-facing documentation and internal routing only; do not show classroom vocabulary, equations, or text tutorials in child play.

#### A. Counting & Number Recognition

1. **Bubble Pop Count:** tap floating bubbles; each pop gives the next spoken count and visual feedback.
2. **Feed the Monster:** feed the requested quantity with an `Eaten / Target` counter, filling slots, and spoken remaining-count feedback.
3. **Shape & Number Match:** drag shuffled number tokens into their corresponding glowing silhouettes; each new round uses a fresh, non-repeating ordered subset.
4. **Firefly Jar:** tap fireflies into a glowing jar until the visual target is reached.

#### B. Putting Together

5. **Magic Blender:** combine two fruit groups; choose the total from the tier-sized answer choices.
6. **Train Car Connect:** couple two passenger cars and choose the combined passenger count.
7. **Rocket Fuel Pods:** drag two fuel groups into a rocket and choose the amount that fills the launch gauge.
8. **Dino Egg Nest:** combine hatchlings from two nests into one nest and choose the total.

#### C. Taking Away

9. **Hungry Monster Snack:** feed a requested number of treats from a starting set and choose the number left.
10. **Balloon Pop Away:** pop the requested balloons and choose how many remain floating.
11. **Frog Pond Jump:** send frogs from a log into a pond and choose how many stay.
12. **Cookie Jar Thief:** let a friendly squirrel take cookies and choose how many remain on the plate.

#### D. Comparing Amounts

13. **Jungle Seesaw:** choose the bigger or smaller of two values as the seesaw tilts.
14. **Hot Air Balloon Race:** choose the balloon with the requested bigger amount and watch it rise.
15. **Treasure Chest Picker:** choose the requested bigger or smaller chest amount to reveal treasure.
16. **Hungry Alligator:** turn a friendly alligator toward the requested bigger number snack.

#### E. Number Trails

17. **Climb the Rocket Stairs:** place three or four values from smallest at the bottom to biggest at the top.
18. **Rainbow Water Slide:** place values from biggest at the top to smallest at the bottom.
19. **Caterpillar Body Builder:** snap shuffled body segments into a smallest-to-biggest caterpillar.
20. **Cloud Ladder Drop:** place clouds from biggest to smallest so a parachuting bunny lands safely.

### Parent-only Stats & Progress

Add a parent-gated Stats & Progress view with total rounds started/sets played, total correct answers (celebrated with star badges), total wrong/retry attempts, and per-skill accuracy for Counting, Putting Together, Taking Away, Comparing Amounts, and Number Trails. Provide clear empty/loading/error states; the child can always return to play.

Stats are aggregated by FastAPI from PostgreSQL telemetry for the current anonymous play session only. This avoids linking a child's activity across sessions or devices without a separately approved parent identity and consent model. The scorecard is descriptive play feedback, not a claim of mastery. No child-facing screen shows scores, accuracy percentages, or pressure to improve.

### Phase 3 success criteria

- All 20 catalog entries are playable, replayable, single-screen experiences and use the same four-tier configuration.
- Feeding feedback updates its eaten/target visuals and spoken count after each successful item.
- Matching presents a new tier-valid subset/layout each round and does not repeat the immediately previous ordered sequence.
- Magic Blender respects Small, Medium, Difficult, and Hard operand/result caps.
- A shared validator and backend schema reject booleans, fractions, negative values, and all values above 99, including nested operands, choices, and answers.
- The parent-gated scorecard shows session totals and all five skill breakdowns from API/PostgreSQL aggregates; gameplay remains usable if telemetry is unavailable.
- The four parent tier names, game catalogs, scores, and classroom concepts stay out of child-facing play UI.
