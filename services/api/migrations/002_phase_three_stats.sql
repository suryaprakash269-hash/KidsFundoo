ALTER TABLE gameplay_events
    DROP CONSTRAINT IF EXISTS gameplay_events_event_type_check;

ALTER TABLE gameplay_events
    ADD CONSTRAINT gameplay_events_event_type_check
    CHECK (
        event_type IN (
            'item_tapped',
            'item_dragged',
            'target_missed',
            'level_started',
            'answer_checked',
            'level_completed',
            'hesitation_duration_ms'
        )
    );

CREATE INDEX IF NOT EXISTS gameplay_events_session_skill_idx
    ON gameplay_events (session_id, received_at)
    INCLUDE (event_type);
