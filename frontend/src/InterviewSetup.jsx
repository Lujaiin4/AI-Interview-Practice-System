import { useState } from "react";
import "./InterviewSetup.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { API_BASE_URL } from "./api.js";
import { useLanguage } from "./language-context.js";

function InterviewSetup({ onBack }) {
  const { t } = useLanguage();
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
      setCvError(t("setup.chooseFileFirst"));
      return;
    }

    const extension = cvFile.name.split(".").pop()?.toLowerCase();
    if (extension !== "pdf" && extension !== "docx") {
      setCvError(t("setup.fileType"));
      return;
    }

    let user;
    try {
      user = JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      user = null;
    }

    if (!user?.user_id) {
      setCvError(t("setup.signInUpload"));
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
        throw new Error(t("setup.uploadFailed"));
      }

      if (!data.cv_id) {
        throw new Error(t("setup.missingCvId"));
      }

      setCvId(data.cv_id);
      setCvSuccess(t("setup.uploadSuccess"));
    } catch (error) {
      setCvId(null);
      const localMessage = [t("setup.uploadFailed"), t("setup.missingCvId")].includes(error.message);
      setCvError(localMessage ? error.message : t("setup.uploadConnection"));
    } finally {
      setCvUploading(false);
    }
  };

  const handleStartInterview = () => {
    const isCvBased = interviewType === "cv_based";

    if (isCvBased && !cvId) {
      setCvError(t("setup.uploadBeforeStart"));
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
          {t("common.backArrow")} {t("common.backToDashboard")}
        </button>
      </Navbar>

      <main className="setup-content">
        <div className="setup-heading">
          <p className="setup-eyebrow">
            {t("setup.personalize")}
          </p>

          <h1>{t("setup.title")}</h1>

          <p>
            {t("setup.description")}
          </p>
        </div>

        <section className="setup-card design-card">
          <div className="setup-section">
            <h2>{t("setup.type")}</h2>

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
                  <strong>{t("setup.technical")}</strong>
                  <small>
                    {t("setup.technicalDescription")}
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
                  <strong>{t("setup.behavioral")}</strong>
                  <small>
                    {t("setup.behavioralDescription")}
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
                  <strong>{t("setup.mixed")}</strong>
                  <small>
                    {t("setup.mixedDescription")}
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
                  <strong>{t("setup.cvBased")}</strong>
                  <small>{t("setup.cvDescription")}</small>
                </span>
              </button>
            </div>
          </div>

          {interviewType === "cv_based" && (
            <section className="cv-upload-section" aria-labelledby="cv-upload-heading">
              <div className="cv-upload-heading">
                <div>
                  <p className="cv-upload-eyebrow">{t("setup.personalizeInterview")}</p>
                  <h2 id="cv-upload-heading">{t("setup.uploadCvTitle")}</h2>
                  <p>{t("setup.uploadCvDescription")}</p>
                </div>
                <span className="cv-upload-icon" aria-hidden="true">↑</span>
              </div>

              <label className="cv-file-picker">
                <span className="cv-file-picker-icon" aria-hidden="true">＋</span>
                <span className="cv-file-picker-copy">
                  <strong>{cvFile ? cvFile.name : t("setup.chooseCv")}</strong>
                  <small>{t("setup.cvHint")}</small>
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
                  {cvUploading ? t("setup.processing") : cvId ? t("setup.uploadDifferent") : t("setup.upload")}
                </button>
                {cvUploading && <span className="cv-upload-spinner" aria-label={t("common.uploading")}></span>}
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
            <h2>{t("setup.answerMode")}</h2>

            <p className="section-description">
              {t("setup.startingAnswerModeDescription")}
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
                  <strong>{t("interview.textAnswer")}</strong>
                  <small>
                    {t("setup.textDescription")}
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
                  <strong>{t("interview.voiceAnswer")}</strong>
                  <small>
                    {t("voice.setupDescription")}
                  </small>
                </span>
              </button>
            </div>

            {answerMode === "voice" && (
              <div className="voice-notice">
                <strong>{t("voice.setupTitle")}</strong>

                <p>
                  {t("voice.setupNotice")}
                </p>
              </div>
            )}
          </div>

          <div className="setup-divider"></div>

          <div className="setup-section">
            <h2>{t("setup.field")}</h2>

            <select
              value={category}
              onChange={(event) =>
                setCategory(event.target.value)
              }
              className="setup-select"
            >
              <option value="computer-science">
                {t("setup.computerScience")}
              </option>

              <option value="software-engineering">
                {t("setup.softwareEngineering")}
              </option>

              <option value="data-science">
                {t("setup.dataScience")}
              </option>

              <option value="cybersecurity">
                {t("setup.cybersecurity")}
              </option>
            </select>
          </div>

          <div className="setup-section">
            <h2>{t("setup.specialization")}</h2>

            <select
              value={specialization}
              onChange={(event) =>
                setSpecialization(event.target.value)
              }
              className="setup-select"
            >
              <option value="">
                {t("setup.selectSpecialization")}
              </option>

              <option value="software_engineering">
                {t("setup.softwareEngineering")}
              </option>

              <option value="artificial_intelligence">
                {t("setup.artificialIntelligence")}
              </option>

              <option value="cybersecurity">
                {t("setup.cybersecurity")}
              </option>

              <option value="data_science">
                {t("setup.dataScience")}
              </option>

              <option value="web_development">
                {t("setup.webDevelopment")}
              </option>

              <option value="cloud_computing">
                {t("setup.cloudComputing")}
              </option>
            </select>
          </div>

          <div className="setup-section">
            <h2>{t("setup.length")}</h2>

            <div className="length-options">
              <button
                className={
                  length === "quick"
                    ? "length-selected"
                    : ""
                }
                onClick={() => setLength("quick")}
              >
                <strong>{t("setup.quick")}</strong>
                <span>{t("setup.fiveQuestions")}</span>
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
                <strong>{t("setup.standard")}</strong>
                <span>{t("setup.eightQuestions")}</span>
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
                <strong>{t("setup.comprehensive")}</strong>
                <span>{t("setup.tenQuestions")}</span>
              </button>
            </div>
          </div>

          <button
            className="start-interview-button"
            onClick={handleStartInterview}
            disabled={interviewType === "cv_based" && (!cvId || cvUploading)}
          >
            {t("setup.start")} →
          </button>
        </section>
      </main>
    </div>
  );
}

export default InterviewSetup;