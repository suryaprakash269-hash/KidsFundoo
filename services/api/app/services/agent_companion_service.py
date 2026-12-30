from typing import Any


async def on_telemetry_event(event: dict[str, Any]) -> None:
    """Async extension point for future moderated, privacy-aware companion work."""
    del event
