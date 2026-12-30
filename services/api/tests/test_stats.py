import asyncio
from uuid import uuid4

from app import main


class FakeCursor:
    async def __aenter__(self) -> "FakeCursor":
        return self

    async def __aexit__(self, *args: object) -> None:
        del args

    async def execute(self, query: str, params: tuple[object, ...]) -> None:
        assert "GROUP BY payload->>'skill_area'" in query
        assert params

    async def fetchall(self) -> list[tuple[str, int, int, int]]:
        return [("counting", 2, 4, 2), ("addition", 1, 2, 0)]


class FakeConnection:
    async def __aenter__(self) -> "FakeConnection":
        return self

    async def __aexit__(self, *args: object) -> None:
        del args

    def cursor(self) -> FakeCursor:
        return FakeCursor()


def test_session_stats_aggregate_by_skill(monkeypatch) -> None:
    async def fake_connect(*args: object, **kwargs: object) -> FakeConnection:
        del args, kwargs
        return FakeConnection()

    monkeypatch.setattr(main.AsyncConnection, "connect", fake_connect)
    session_id = uuid4()

    result = asyncio.run(main.get_session_stats(session_id))

    assert result.session_id == session_id
    assert result.rounds_played == 3
    assert result.correct_answers == 6
    assert result.retry_attempts == 2
    assert result.accuracy == 0.75
    assert result.by_skill["counting"].accuracy == 2 / 3
    assert result.by_skill["ordering"].rounds_played == 0
