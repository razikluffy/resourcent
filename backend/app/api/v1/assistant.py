from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.agents.graph import build_toolmate_graph
from app.core.security import CurrentUser, get_current_user
from app.database.session import get_db
from app.schemas.domain import (
    AssistantChatRequest,
    AssistantConfirmRequest,
    MachineCreate,
    RentalReturnRequest,
)
from app.services.business_service import add_machines_service, process_return_service

router = APIRouter(prefix="/assistant", tags=["LangGraph AI Assistant"])


@router.post("/chat")
async def assistant_chat(
    req: AssistantChatRequest,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    graph = build_toolmate_graph(db)
    result = await graph.ainvoke({
        "message": req.message,
        "language": req.language,
        "shop_id": user.shop_id,
        "user_id": user.user_id,
        "user_name": user.full_name,
        "intent": "",
        "entities": {},
        "agent_used": "Inventory Agent",
        "provider_used": "rule_based",
        "reply": "",
        "data": None,
        "confirmation": None,
    })
    return {
        "reply": result["reply"],
        "agent_used": result["agent_used"],
        "provider_used": result["provider_used"],
        "data": result.get("data"),
        "confirmation": result.get("confirmation"),
    }


@router.post("/confirm")
async def assistant_confirm(
    req: AssistantConfirmRequest,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    p = req.payload
    if req.action_type == "add_machines":
        created = await add_machines_service(
            db, user.shop_id, user.user_id, user.full_name, MachineCreate(**p)
        )
        return {
            "success": True,
            "message": f"Added {len(created)} machine(s): {', '.join(m.asset_code for m in created)}",
        }
    if req.action_type == "process_return":
        rental_id = p.pop("rental_id", None)
        if not rental_id:
            raise HTTPException(status_code=400, detail="Missing rental_id")
        rental = await process_return_service(
            db, user.shop_id, user.user_id, user.full_name, rental_id, RentalReturnRequest(**p)
        )
        return {
            "success": True,
            "message": f"Return processed for {rental.rental_number}. Status: {rental.status}",
        }
    raise HTTPException(status_code=400, detail="Unsupported confirmation action")
