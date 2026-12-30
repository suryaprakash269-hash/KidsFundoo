import { DifficultyLevel, GameMode } from "./challenges";

export type EventType =
  | "item_tapped"
  | "item_dragged"
  | "target_missed"
  | "level_completed"
  | "hesitation_duration_ms";

export type TelemetryDetails = {
  item_kind?: string;
  duration_ms?: number;
  attempt_count?: number;
  correct_count?: number;
  difficulty_level?: DifficultyLevel;
  operands?: number[];
  attempt_duration_ms?: number;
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
  details: TelemetryDetails = {},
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
