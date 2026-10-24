"""CV upload endpoints."""

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import CV, User
from app.schemas.cv import CVUploadResponse
from app.services.cv_service import (
    MAX_CV_UPLOAD_SIZE_BYTES,
    CVExtractionError,
    extract_cv_text,
)


router = APIRouter()


@router.post("/upload", response_model=CVUploadResponse)
def upload_cv(
    user_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Extract text from a PDF/DOCX CV and save it for its user."""

    user = db.query(User).filter(User.id == user_id).first()

    if user is None:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="A CV filename is required",
        )

    safe_file_name = file.filename.replace("\\", "/").rsplit("/", 1)[-1]

    if not safe_file_name:
        raise HTTPException(
            status_code=400,
            detail="A CV filename is required",
        )

    try:
        file_content = file.file.read(MAX_CV_UPLOAD_SIZE_BYTES + 1)
    finally:
        file.file.close()

    if len(file_content) > MAX_CV_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail="CV file exceeds the 10 MB upload limit",
        )

    try:
        extracted_text = extract_cv_text(
            file_name=safe_file_name,
            file_content=file_content,
        )
    except CVExtractionError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=str(exc),
        ) from exc

    cv = CV(
        user_id=user_id,
        file_name=safe_file_name,
        extracted_text=extracted_text,
    )

    try:
        db.add(cv)
        db.commit()
        db.refresh(cv)
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to save the uploaded CV",
        ) from exc

    return CVUploadResponse(
        cv_id=cv.id,
        file_name=cv.file_name,
        extracted_text_length=len(extracted_text),
        message="CV uploaded and text extracted successfully",
    )