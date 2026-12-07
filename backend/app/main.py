"""
Entry point of the FastAPI application.

This file is responsible ONLY for:
- Creating the FastAPI app instance
- Registering (including) all routers
- Basic app-wide configuration (CORS, title, version)

No business logic, no database connections, no AI calls happen here.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import APP_NAME, APP_VERSION
from app.core.voice_upload_limit import VoiceUploadLimitMiddleware
from app.routers import auth, dashboard, interview, cv, history, learning, voice

# Create the FastAPI application instance.
# Title and version are pulled from config.py so there's one
# single source of truth for app metadata.
app = FastAPI(
    title=APP_NAME,
    description="Backend API for the AI Interview Practice System graduation project",
    version=APP_VERSION,
)

app.add_middleware(VoiceUploadLimitMiddleware)

# Allow the React frontend (running on a different port during development)
# to send requests to this backend.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For development only. Restrict this in production.
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register all routers.
# Each router file groups endpoints related to one feature area.
app.include_router(auth.router, prefix="/auth", tags=["Authentication"])
app.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
app.include_router(interview.router, prefix="/interview", tags=["Interview"])
app.include_router(learning.router, prefix="/interview", tags=["Learning recommendations"])
app.include_router(voice.router, prefix="/interview", tags=["Voice answers"])
app.include_router(cv.router, prefix="/interview/cv", tags=["CV"])
app.include_router(history.router, prefix="/history", tags=["History"])


@app.get("/")
def read_root():
    """Simple health-check endpoint to confirm the API is running."""
    return {"message": f"{APP_NAME} API is running"}