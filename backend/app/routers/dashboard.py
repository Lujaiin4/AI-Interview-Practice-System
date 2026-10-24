"""
Dashboard endpoints.

Dashboard is a simple navigation hub (Start Interview, Interview History,
Logout). Most of its functionality is frontend navigation, so this router
stays minimal. Placeholder only for Step 3.
"""

from fastapi import APIRouter

router = APIRouter()


@router.get("/")
def get_dashboard():
    """Placeholder for any future dashboard-related data."""
    return {"message": "Dashboard endpoint placeholder"}