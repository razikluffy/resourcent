from typing import Any, Optional, TypedDict


class AgentState(TypedDict):
    message: str
    language: str  # "en" | "ta" | "tanglish"
    shop_id: str
    user_id: str
    user_name: str
    intent: str
    entities: dict[str, Any]
    agent_used: str
    provider_used: str
    reply: str
    data: Optional[Any]
    confirmation: Optional[dict[str, Any]]
