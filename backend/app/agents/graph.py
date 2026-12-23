import re
from langgraph.graph import END, StateGraph
from sqlalchemy.ext.asyncio import AsyncSession
from app.agents.providers.llm import classify_intent_with_llm
from app.agents.state import AgentState
from app.agents.tools.business_tools import (
    add_machine_draft,
    get_active_rentals,
    get_daily_collection,
    get_machine_stock,
    get_maintenance_details,
    get_monthly_revenue,
    get_overdue_machines,
    get_pending_payments,
    return_machine_draft,
    search_machine,
)

TAMIL_NUMS = {"ஒன்று": 1, "இரண்டு": 2, "மூன்று": 3, "நான்கு": 4, "ஐந்து": 5}


def _extract_qty(text: str) -> int:
    m = re.search(r"\b(\d{1,2})\b", text)
    if m:
        return int(m.group(1))
    for k, v in TAMIL_NUMS.items():
        if k in text:
            return v
    return 1


def _extract_rate(text: str) -> int:
    m = re.search(r"(?:₹|rs\.?|rupees?|rent|at)\s*(\d{2,5})", text, re.I) or re.search(
        r"(\d{2,5})\s*(?:rupees?|rs|per\s*day|/day)", text, re.I
    )
    return int(m.group(1)) if m else 300


async def _understand_node(state: AgentState) -> AgentState:
    msg = state["message"]
    q = msg.lower()

    llm_res = await classify_intent_with_llm(msg)
    if llm_res:
        parsed, provider = llm_res
        state["intent"] = parsed.get("intent", "other")
        state["entities"] = parsed
        state["provider_used"] = provider
        return state

    state["provider_used"] = "rule_based"
    if any(w in q for w in ["add", "சேர்க்க", "pudhusa"]) and any(
        w in q for w in ["machine", "drill", "grinder", "மெஷின்", "டிரில்"]
    ):
        state["intent"] = "add_machines"
        state["entities"] = {
            "quantity": _extract_qty(msg),
            "rate": _extract_rate(msg),
            "brand": "Bosch" if "bosch" in q else "Makita" if "makita" in q else "Bosch",
            "name_en": "Angle Grinder" if "grinder" in q else "Drilling Machine",
        }
    elif "return" in q and any(w in q for w in ["returned", "pannitaru", "திரும்ப வந்துவிட்டது"]):
        first_word = re.sub(r"[^a-zA-Z\u0B80-\u0BFF]", "", msg.split()[0]) or "Kumar"
        state["intent"] = "process_return"
        state["entities"] = {"customer": "Kumar" if first_word == "குமார்" else first_word}
    elif any(w in q for w in ["not been returned", "return aagala", "திரும்ப வரவில்லை", "overdue"]):
        state["intent"] = "overdue_machines"
    elif any(w in q for w in ["pending payment", "payment kudukala", "பணம் கொடுக்கவில்லை", "baaki"]):
        state["intent"] = "pending_payments"
    elif any(w in q for w in ["income", "collection", "revenue", "வந்தது", "evlo"]):
        state["intent"] = "revenue_summary"
    elif any(w in q for w in ["repair", "maintenance", "பழுது"]):
        state["intent"] = "maintenance"
    elif any(w in q for w in ["available", "stock", "drill", "grinder"]):
        state["intent"] = "available_machines"
        state["entities"] = {"query": "drill" if "drill" in q else "grinder" if "grinder" in q else None}
    else:
        state["intent"] = "search_machine"
        state["entities"] = {"query": msg}
    return state


def build_toolmate_graph(db: AsyncSession):
    async def execute_tool_node(state: AgentState) -> AgentState:
        intent = state["intent"]
        shop_id = state["shop_id"]
        lang = state["language"]
        ent = state.get("entities", {})

        if intent == "add_machines":
            state["agent_used"] = "Inventory Agent"
            draft = await add_machine_draft(
                db,
                shop_id,
                ent.get("name_en", "Drilling Machine"),
                ent.get("brand", "Bosch"),
                int(ent.get("quantity", 1)),
                int(ent.get("rate", 300)),
            )
            state["confirmation"] = draft
            state["reply"] = (
                "புதிய இயந்திர சேர்க்கையை உறுதி செய்யவும்:"
                if lang == "ta"
                else "I have prepared the following machine entry for your confirmation:"
            )
        elif intent == "process_return":
            state["agent_used"] = "Rental Agent"
            res = await return_machine_draft(db, shop_id, ent.get("customer", "Kumar"))
            if "confirmation" in res:
                state["confirmation"] = res["confirmation"]
                state["reply"] = "Please review the return and financial summary before confirming:"
            else:
                state["reply"] = res.get("error", "Rental not found.")
        elif intent == "overdue_machines":
            state["agent_used"] = "Overdue Agent"
            active = await get_active_rentals(db, shop_id)
            overdue = await get_overdue_machines(db, shop_id)
            state["data"] = active
            state["reply"] = (
                f"தற்போது {len(active)} வாடகைகள் திரும்ப வரவில்லை ({len(overdue)} தாமதம்)."
                if lang == "ta"
                else f"There are {len(active)} unreturned rentals ({len(overdue)} overdue)."
            )
        elif intent == "pending_payments":
            state["agent_used"] = "Financial Agent"
            pending = await get_pending_payments(db, shop_id)
            state["data"] = pending
            state["reply"] = f"{len(pending)} customer(s) have pending payments:"
        elif intent == "revenue_summary":
            state["agent_used"] = "Financial Agent"
            daily = await get_daily_collection(db, shop_id)
            monthly = await get_monthly_revenue(db, shop_id)
            state["data"] = {**daily, **monthly}
            state["reply"] = (
                f"இன்றைய வசூல்: {daily['today_collection']} | மாத வருமானம்: {monthly['monthly_revenue']}"
                if lang == "ta"
                else f"Today's Collection: {daily['today_collection']} | Monthly Revenue: {monthly['monthly_revenue']}"
            )
        elif intent == "maintenance":
            state["agent_used"] = "Maintenance Agent"
            maint = await get_maintenance_details(db, shop_id)
            state["data"] = maint["machines"]
            state["reply"] = f"{maint['under_repair_count']} machine(s) currently under maintenance."
        elif intent == "available_machines":
            state["agent_used"] = "Inventory Agent"
            stock = await get_machine_stock(db, shop_id, ent.get("query"))
            state["data"] = stock["machines"]
            state["reply"] = f"{stock['count']} machine(s) currently available in stock."
        else:
            state["agent_used"] = "Inventory Agent"
            matches = await search_machine(db, shop_id, ent.get("query", state["message"]))
            state["data"] = matches
            state["reply"] = (
                f"Found {len(matches)} matching machine(s)."
                if matches
                else "Ask me about available stock, unreturned machines, pending payments, or today's collection."
            )
        return state

    graph = StateGraph(AgentState)
    graph.add_node("understand", _understand_node)
    graph.add_node("execute_tool", execute_tool_node)
    graph.set_entry_point("understand")
    graph.add_edge("understand", "execute_tool")
    graph.add_edge("execute_tool", END)
    return graph.compile()
