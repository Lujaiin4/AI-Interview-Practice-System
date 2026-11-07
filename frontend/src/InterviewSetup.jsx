import { useState } from "react";
import "./InterviewSetup.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { API_BASE_URL } from "./api.js";

function InterviewSetup({ onBack }) {
  const [interviewType, setInterviewType] = useState("technical");
  const [category, setCategory] = useState("computer-science");
  const [specialization, setSpecialization] = useState(
    "software_engineering"
  );
  const [length, setLength] = useState("standard");
  const [answerMode, setAnswerMode] = useState("text");
  const [cvFile, setCvFile] = useState(null);
  const [cvId, setCvId] = useState(null);
  const [cvUploading, setCvUploading] = useState(false);
  const [cvError, setCvError] = useState("");
  const [cvSuccess, setCvSuccess] = useState("");

  const handleCvFileChange = (event) => {
    const selectedFile = event.target.files?.[0] || null;
    setCvFile(selectedFile);
    setCvId(null);
    setCvError("");
    setCvSuccess("");
  };

  const handleUploadCv = async () => {
    if (!cvFile) {
      setCvError("Choose a PDF or DOCX file first.");
      return;
    }

    const extension = cvFile.name.split(".").pop()?.toLowerCase();
    if (extension !== "pdf" && extension !== "docx") {
      setCvError("Only PDF and DOCX files are supported.");
      return;
    }

    let user;
    try {
      user = JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      user = null;
    }

    if (!user?.user_id) {
      setCvError("Sign in before uploading a CV.");
      return;
    }

    const formData = new FormData();
    formData.append("user_id", String(user.user_id));
    formData.append("file", cvFile);

    setCvUploading(true);
    setCvError("");
    setCvSuccess("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/interview/cv/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "CV upload failed. Please try again.");
      }

      if (!data.cv_id) {
        throw new Error("The server did not return a CV ID. Please upload again.");
      }

      setCvId(data.cv_id);
      setCvSuccess(
        data.message || "CV uploaded and processed successfully."
      );
    } catch (error) {
      setCvId(null);
      setCvError(
        error.message || "CV upload failed. Check your connection and try again."
      );
    } finally {
      setCvUploading(false);
    }
  };

  const handleStartInterview = () => {
    const isCvBased = interviewType === "cv_based";

    if (isCvBased && !cvId) {
      setCvError("Upload your CV successfully before starting.");
      return;
    }

    const interviewSettings = {
      mode: isCvBased ? "cv_based" : "general",

      interviewType,

      category:
        isCvBased
          ? null
          : interviewType === "behavioral"
          ? "hr"
          : interviewType === "mixed"
          ? "mixed"
          : "technical",

      specialization:
        isCvBased || interviewType === "behavioral"
          ? null
          : specialization,

      length,
      answerMode,
      difficulty: "intermediate",
      ...(isCvBased ? { cv_id: cvId } : {}),
    };

    localStorage.setItem(
      "interviewSettings",
      JSON.stringify(interviewSettings)
    );

    window.location.href = "/interview";
  };

  return (
    <div className="setup-page">
      <div className="setup-background-circle circle-one"></div>
      <div className="setup-background-circle circle-two"></div>

      <Navbar
        className="setup-navbar"
        brand={
          <Brand
            onClick={() => (window.location.href = "/")}
          />
        }
      >
        <button
          className="back-button secondary-button"
          onClick={onBack}
        >
          ← Back to Dashboard
        </button>
      </Navbar>

      <main className="setup-content">
        <div className="setup-heading">
          <p className="setup-eyebrow">
            PERSONALIZE YOUR PRACTICE
          </p>

          <h1>Set Up Your Interview</h1>

          <p>
            Choose your interview preferences and practice in
            a realistic interview environment.
          </p>
        </div>

        <section className="setup-card design-card">
          <div className="setup-section">
            <h2>Interview Type</h2>

            <div className="setup-options setup-type-options">
              <button
                className={`setup-option ${
                  interviewType === "technical"
                    ? "selected"
                    : ""
                }`}
                onClick={() =>
                  setInterviewType("technical")
                }
              >
                <span className="option-icon">💻</span>

                <span>
                  <strong>Technical</strong>
                  <small>
                    Technical and coding questions
                  </small>
                </span>
              </button>

              <button
                className={`setup-option ${
                  interviewType === "behavioral"
                    ? "selected"
                    : ""
                }`}
                onClick={() =>
                  setInterviewType("behavioral")
                }
              >
                <span className="option-icon">🧠</span>

                <span>
                  <strong>Behavioral</strong>
                  <small>
                    Experience and personality questions
                  </small>
                </span>
              </button>

              <button
                className={`setup-option ${
                  interviewType === "mixed"
                    ? "selected"
                    : ""
                }`}
                onClick={() =>
                  setInterviewType("mixed")
                }
              >
                <span className="option-icon">🎯</span>

                <span>
                  <strong>Mixed</strong>
                  <small>
                    Technical and behavioral questions
                  </small>
                </span>
              </button>

              <button
                className={`setup-option cv-setup-option ${
                  interviewType === "cv_based" ? "selected" : ""
                }`}
                onClick={() => setInterviewType("cv_based")}
              >
                <span className="option-icon">📄</span>

                <span>
                  <strong>CV-Based</strong>
                  <small>Practice using your resume</small>
                </span>
              </button>
            </div>
          </div>

          {interviewType === "cv_based" && (
            <section className="cv-upload-section" aria-labelledby="cv-upload-heading">
              <div className="cv-upload-heading">
                <div>
                  <p className="cv-upload-eyebrow">PERSONALIZE YOUR INTERVIEW</p>
                  <h2 id="cv-upload-heading">Upload your CV</h2>
                  <p>We’ll extract the text to prepare your CV-based practice.</p>
                </div>
                <span className="cv-upload-icon" aria-hidden="true">↑</span>
              </div>

              <label className="cv-file-picker">
                <span className="cv-file-picker-icon" aria-hidden="true">＋</span>
                <span className="cv-file-picker-copy">
                  <strong>{cvFile ? cvFile.name : "Choose a CV file"}</strong>
                  <small>PDF or DOCX, up to 10 MB</small>
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleCvFileChange}
                  disabled={cvUploading}
                />
              </label>

              <div className="cv-upload-actions">
                <button
                  className="cv-upload-button secondary-button"
                  type="button"
                  onClick={handleUploadCv}
                  disabled={!cvFile || cvUploading}
                >
                  {cvUploading ? "Uploading and processing..." : cvId ? "Upload a different CV" : "Upload CV"}
                </button>
                {cvUploading && <span className="cv-upload-spinner" aria-label="Uploading"></span>}
              </div>

              {cvError && (
                <p className="cv-upload-message cv-upload-error" role="alert">
                  {cvError}
                </p>
              )}
              {cvSuccess && (
                <p className="cv-upload-message cv-upload-success" role="status">
                  <span aria-hidden="true">✓</span> {cvSuccess}
                </p>
              )}
            </section>
          )}

          <div className="setup-divider"></div>

          <div className="setup-section">
            <h2>Answer Mode</h2>

            <p className="section-description">
              Choose how you want to answer the interview
              questions.
            </p>

            <div className="setup-options">
              <button
                className={`setup-option ${
                  answerMode === "text"
                    ? "selected"
                    : ""
                }`}
                onClick={() =>
                  setAnswerMode("text")
                }
              >
                <span className="option-icon">⌨️</span>

                <span>
                  <strong>Text Interview</strong>
                  <small>
                    Read the question and type your answer
                  </small>
                </span>
              </button>

              <button
                className={`setup-option ${
                  answerMode === "voice"
                    ? "selected"
                    : ""
                }`}
                onClick={() =>
                  setAnswerMode("voice")
                }
              >
                <span className="option-icon">🎙️</span>

                <span>
                  <strong>Voice Interview</strong>
                  <small>
                    Listen to the AI and answer using your
                    voice
                  </small>
                </span>
              </button>
            </div>

            {answerMode === "voice" && (
              <div className="voice-notice">
                <strong>Voice mode preview</strong>

                <p>
                  The AI will ask questions using voice,
                  record your answer, convert it to text,
                  and analyze your answer and speaking
                  patterns.
                </p>
              </div>
            )}
          </div>

          <div className="setup-divider"></div>

          <div className="setup-section">
            <h2>Field</h2>

            <select
              value={category}
              onChange={(event) =>
                setCategory(event.target.value)
              }
              className="setup-select"
            >
              <option value="computer-science">
                Computer Science
              </option>

              <option value="software-engineering">
                Software Engineering
              </option>

              <option value="data-science">
                Data Science
              </option>

              <option value="cybersecurity">
                Cybersecurity
              </option>
            </select>
          </div>

          <div className="setup-section">
            <h2>Specialization</h2>

            <select
              value={specialization}
              onChange={(event) =>
                setSpecialization(event.target.value)
              }
              className="setup-select"
            >
              <option value="">
                Select a specialization
              </option>

              <option value="software_engineering">
                Software Engineering
              </option>

              <option value="artificial_intelligence">
                Artificial Intelligence
              </option>

              <option value="cybersecurity">
                Cybersecurity
              </option>

              <option value="data_science">
                Data Science
              </option>

              <option value="web_development">
                Web Development
              </option>

              <option value="cloud_computing">
                Cloud Computing
              </option>
            </select>
          </div>

          <div className="setup-section">
            <h2>Interview Length</h2>

            <div className="length-options">
              <button
                className={
                  length === "quick"
                    ? "length-selected"
                    : ""
                }
                onClick={() => setLength("quick")}
              >
                <strong>Quick</strong>
                <span>5 questions</span>
              </button>

              <button
                className={
                  length === "standard"
                    ? "length-selected"
                    : ""
                }
                onClick={() =>
                  setLength("standard")
                }
              >
                <strong>Standard</strong>
                <span>8 questions</span>
              </button>

              <button
                className={
                  length === "comprehensive"
                    ? "length-selected"
                    : ""
                }
                onClick={() =>
                  setLength("comprehensive")
                }
              >
                <strong>Comprehensive</strong>
                <span>10 questions</span>
              </button>
            </div>
          </div>

          <button
            className="start-interview-button"
            onClick={handleStartInterview}
            disabled={interviewType === "cv_based" && (!cvId || cvUploading)}
          >
            Start Interview →
          </button>
        </section>
      </main>
    </div>
  );
}

export default InterviewSetup;