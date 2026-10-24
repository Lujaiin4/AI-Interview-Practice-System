"""In-memory CV validation and text extraction helpers."""

from io import BytesIO
from pathlib import PurePosixPath
from zipfile import ZipFile

from docx import Document
from pypdf import PdfReader


MAX_CV_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024


class CVExtractionError(Exception):
    """An expected validation or text-extraction failure for an uploaded CV."""

    def __init__(self, message: str, status_code: int = 422):
        super().__init__(message)
        self.status_code = status_code


def extract_cv_text(file_name: str, file_content: bytes) -> str:
    """Validate PDF/DOCX bytes and return extracted, non-empty text."""

    extension = PurePosixPath(file_name).suffix.lower()

    if extension not in {".pdf", ".docx"}:
        raise CVExtractionError(
            "Unsupported CV file type. Upload a PDF or DOCX file.",
            status_code=415,
        )

    if not file_content:
        raise CVExtractionError("The uploaded CV file is empty.")

    if extension == ".pdf":
        if not file_content.startswith(b"%PDF-"):
            raise CVExtractionError("The uploaded file is not a valid PDF.")

        try:
            reader = PdfReader(BytesIO(file_content), strict=False)
            if reader.is_encrypted and not reader.decrypt(""):
                raise CVExtractionError(
                    "Password-protected PDFs are not supported."
                )
            extracted_text = "\n".join(
                page.extract_text() or ""
                for page in reader.pages
            )
        except CVExtractionError:
            raise
        except Exception as exc:
            raise CVExtractionError(
                "The PDF could not be read. Check that it is a valid, unprotected PDF."
            ) from exc
    else:
        try:
            with ZipFile(BytesIO(file_content)) as docx_archive:
                if "word/document.xml" not in docx_archive.namelist():
                    raise CVExtractionError(
                        "The uploaded file is not a valid DOCX document."
                    )

            document = Document(BytesIO(file_content))
            text_parts = [
                paragraph.text
                for paragraph in document.paragraphs
                if paragraph.text.strip()
            ]
            for table in document.tables:
                for row in table.rows:
                    for cell in row.cells:
                        if cell.text.strip():
                            text_parts.append(cell.text)
            extracted_text = "\n".join(text_parts)
        except CVExtractionError:
            raise
        except Exception as exc:
            raise CVExtractionError(
                "The DOCX file could not be read. Check that it is a valid DOCX document."
            ) from exc

    extracted_text = extracted_text.replace("\x00", " ").strip()

    if not extracted_text:
        raise CVExtractionError(
            "No readable text was found. Scanned or image-only CVs are not supported; upload a text-based PDF or DOCX."
        )

    return extracted_text