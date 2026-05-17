from fastapi import APIRouter
from ..models.schemas import SearchRequest
from ..services.search_service import search_web

router = APIRouter(prefix="/api/search", tags=["search"])


@router.post("")
async def search(req: SearchRequest):
    results = search_web(req.query)
    return {"results": results}
