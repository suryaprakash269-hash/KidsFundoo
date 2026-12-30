import { DifficultyLevel, GameMode, SkillArea } from "./challenges";

export type EventType =
  | "item_tapped"
  | "item_dragged"
  | "target_missed"
  | "level_started"
  | "answer_checked"
  | "level_completed"
  | "hesitation_duration_ms";

export type TelemetryDetails = {
  round_id: string;
  skill_area: SkillArea;
  difficulty_level: DifficultyLevel;
  operands: number[];
  attempt_duration_ms: number;
  choices?: number[];
  expected_order?: number[];
  target_count?: number;
  answer?: number;
  comparison?: "bigger" | "smaller";
  item_kind?: string;
  attempt_count?: number;
  correct_count?: number;
  is_correct?: boolean;
};

export type SkillStats = {
  rounds_played: number;
  correct_answers: number;
  retry_attempts: number;
  accuracy: number;
};

export type SessionStats = {
  session_id: string;
  rounds_played: number;
  correct_answers: number;
  retry_attempts: number;
  accuracy: number;
  by_skill: Record<SkillArea, SkillStats>;
};

type TelemetryEvent = {
  event_id: string;
  session_id: string;
  event_type: EventType;
  occurred_at: string;
  payload: TelemetryDetails & { game_mode: GameMode };
};

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export async function trackEvent(
  sessionId: string,
  eventType: EventType,
  gameMode: GameMode,
  details: TelemetryDetails,
): Promise<DifficultyLevel | null> {
  if (!sessionId) return null;

  const event: TelemetryEvent = {
    event_id: crypto.randomUUID(),
    session_id: sessionId,
    event_type: eventType,
    occurred_at: new Date().toISOString(),
    payload: { game_mode: gameMode, ...details },
  };

  try {
    const response = await fetch(`${apiBaseUrl}/api/v1/telemetry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
      keepalive: true,
    });
    if (!response.ok) {
      console.warn(`Telemetry was rejected with status ${response.status}.`);
      return null;
    }
    const result = await response.json() as { next_difficulty_level?: DifficultyLevel | null };
    return result.next_difficulty_level ?? null;
  } catch (error) {
    console.warn("Telemetry could not be delivered; play will continue.", error);
    return null;
  }
}

export async function fetchSessionStats(sessionId: string): Promise<SessionStats | null> {
  if (!sessionId) return null;
  try {
    const response = await fetch(`${apiBaseUrl}/api/v1/stats/${sessionId}`, { cache: "no-store" });
    if (!response.ok) {
      console.warn(`Session stats could not be loaded (status ${response.status}).`);
      return null;
    }
    return await response.json() as SessionStats;
  } catch (error) {
    console.warn("Session stats are unavailable; play will continue.", error);
    return null;
  }
}
