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
