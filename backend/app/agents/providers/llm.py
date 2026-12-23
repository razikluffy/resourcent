import json
from typing import Optional
import httpx
from app.core.config import settings


async def classify_intent_with_llm(message: str) -> Optional[tuple[dict, str]]:
    """
    Interchangeable Gemini & Groq provider adapter using HTTPX.
    Returns (parsed_json, provider_name) or None if keys are absent / quota fails.
    """
    system_prompt = (
        "You are ToolMate Assistant for a Tamil Nadu power tools rental shop. "
        "Classify the English, Tamil, or Tanglish message into JSON: "
        '{"intent":"available_machines"|"unreturned_rentals"|"overdue_machines"|"pending_payments"|'
        '"revenue_summary"|"maintenance"|"add_machines"|"process_return"|"search_machine"|"other",'
        '"query":"","quantity":1,"rate":300,"brand":"Bosch","customer":""}'
    )

    if settings.AI_PROVIDER == "gemini" and settings.GEMINI_API_KEY:
        try:
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
            )
            async with httpx.AsyncClient(timeout=8.0) as client:
                res = await client.post(
                    url,
                    json={
                        "systemInstruction": {"parts": [{"text": system_prompt}]},
                        "contents": [{"role": "user", "parts": [{"text": message}]}],
                        "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
                    },
                )
                if res.status_code == 200:
                    txt = res.json()["candidates"][0]["content"]["parts"][0]["text"]
                    return json.loads(txt), "gemini"
        except Exception:
            pass

    if settings.GROQ_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                res = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"},
                    json={
                        "model": settings.GROQ_MODEL,
                        "temperature": 0.1,
                        "response_format": {"type": "json_object"},
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": message},
                        ],
                    },
                )
                if res.status_code == 200:
                    txt = res.json()["choices"][0]["message"]["content"]
                    return json.loads(txt), "groq"
        except Exception:
            pass

    return None
