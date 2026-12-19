from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from ..ai_assistant import build_user_context, call_llm_if_configured
from ..auth import get_current_user
from ..config import get_settings
from ..database import get_db
from ..models import ChatMessage, User
from ..schemas import ChatMessageOut, ChatRequest

router = APIRouter(prefix="/assistant", tags=["assistant"])

SUGGESTED_PROMPTS = [
    "How much protein do I need today?",
    "What nutrients am I missing?",
    "Suggest an Indian dinner based on my remaining nutrition targets.",
    "How can I improve my workout?",
    "Am I sleeping enough?",
    "What progress have I made this month?",
]


@router.get("/info")
def assistant_info():
    settings = get_settings()
    provider = (settings.AI_PROVIDER or "none").lower().strip()
    external_active = (
        (provider == "openai" and bool(settings.OPENAI_API_KEY))
        or (provider == "gemini" and bool(settings.GEMINI_API_KEY))
    )
    return {
        "mode": f"{provider} (external LLM)" if external_active else "local-grounded (built-in data analytics)",
        "external_configured": external_active,
        "suggested_prompts": SUGGESTED_PROMPTS,
        "disclaimer": (
            "Responses are grounded solely in your recorded data and general evidence-based nutrition/fitness references. "
            "Estimates are clearly marked. MyBody AI does not diagnose diseases, prescribe medicines, or replace a clinician."
        ),
    }


@router.get("/history", response_model=List[ChatMessageOut])
def chat_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.asc())
        .limit(100)
        .all()
    )
    return [ChatMessageOut.model_validate(m) for m in msgs]


@router.post("/chat", response_model=ChatMessageOut)
async def send_chat(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_msg = ChatMessage(
        user_id=current_user.id,
        role="user",
        content=payload.message.strip(),
        provider="user",
    )
    db.add(user_msg)
    db.commit()

    ctx = build_user_context(db, current_user)
    reply_text, provider = await call_llm_if_configured(payload.message.strip(), ctx)

    assistant_msg = ChatMessage(
        user_id=current_user.id,
        role="assistant",
        content=reply_text,
        provider=provider,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)
    return ChatMessageOut.model_validate(assistant_msg)


@router.delete("/history", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(ChatMessage).filter(ChatMessage.user_id == current_user.id).delete()
    db.commit()
    return None
