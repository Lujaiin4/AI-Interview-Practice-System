"""
Interview history / performance endpoints.

Covers the Interview History page: summary stats (Best Score, Average Score,
Total Interviews), the list of past interviews, and full details for a
single interview. Placeholder only for Step 3 - no database queries yet.
"""

from fastapi import APIRouter

router = APIRouter()


@router.get("/stats")
def get_stats():
    """Placeholder for Best Score, Average Score, Total Interviews."""
    return {"message": "Interview history stats endpoint placeholder"}


@router.get("/")
def get_history():
    """Placeholder for the list of past interviews."""
    return {"message": "Interview history endpoint placeholder"}


@router.get("/{interview_id}")
def get_history_detail(interview_id: int):
    """Placeholder for the full report of a single past interview."""
    return {"message": "Interview details endpoint placeholder"}