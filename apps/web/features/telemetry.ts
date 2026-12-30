export type GameMode = "bubbles" | "monster" | "matching";
export type EventType =
  | "item_tapped"
  | "item_dragged"
  | "target_missed"
  | "level_completed"
  | "hesitation_duration_ms";

type TelemetryEvent = {
  event_id: string;
  session_id: string;
  event_type: EventType;
  occurred_at: string;
  payload: {
    game_mode: GameMode;
    item_kind?: string;
    duration_ms?: number;
    attempt_count?: number;
  };
};

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export async function trackEvent(
  sessionId: string,
  eventType: EventType,
  gameMode: GameMode,
  details: Pick<TelemetryEvent["payload"], "item_kind" | "duration_ms" | "attempt_count"> = {},
): Promise<void> {
  if (!sessionId) return;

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
      console.error(`Telemetry was rejected with status ${response.status}.`);
    }
  } catch (error) {
    console.error("Telemetry could not be delivered; play will continue.", error);
  }
}
