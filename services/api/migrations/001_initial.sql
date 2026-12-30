CREATE TABLE IF NOT EXISTS gameplay_events (
    event_id UUID PRIMARY KEY,
    session_id UUID NOT NULL,
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'item_tapped',
            'item_dragged',
            'target_missed',
            'level_completed',
            'hesitation_duration_ms'
        )
    ),
    occurred_at TIMESTAMPTZ NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    payload JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS gameplay_events_received_at_idx
    ON gameplay_events (received_at);
