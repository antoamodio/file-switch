'use client';
import React, { useRef, useState } from "react";

const operationOptions = [
  {
    value: "convert",
    label: "Converti in MP4",
    helper: "MOD/MOV/MPG → MP4 ottimizzato",
  },
  {
    value: "compress",
    label: "Comprimi video",
    helper: "Riduci peso dei file MP4/MOV/WebM",
  },
  {
    value: "compressImage",
    label: "Comprimi immagini",
    helper: "JPG/PNG → JPEG compresso",
  },
];

export default function InputFile() {
  const [dragActive, setDragActive] = useState(false);
  const [files, setFiles] = useState([]);
  const [operation, setOperation] = useState("convert");
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");
  const [downloads, setDownloads] = useState([]);
  const [successMessage, setSuccessMessage] = useState("");
  const fileInputRef = useRef(null);

  const handleDrag = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.type === "dragenter" || event.type === "dragover") {
      setDragActive(true);
    } else if (event.type === "dragleave") {
      setDragActive(false);
    }
  };

  const addFiles = (fileList) => {
    if (!fileList || !fileList.length) return;
    const list = Array.from(fileList);
    setFiles((prev) => [...prev, ...list]);
    setError("");
    setSuccessMessage("");
    setDownloads([]);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    if (event.dataTransfer?.files) {
      addFiles(event.dataTransfer.files);
    }
  };

  const handleChange = (event) => {
    addFiles(event.target.files);
    event.target.value = "";
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async () => {
    if (!files.length) {
      setError("Seleziona almeno un file da elaborare.");
      return;
    }

    const formData = new FormData();
    formData.append("operationType", operation);
    files.forEach((file) => formData.append("files", file));

    try {
      setIsProcessing(true);
      setError("");
      setSuccessMessage("");
      setDownloads([]);

      const response = await fetch("/api/process", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || "Errore durante la conversione.");
      }

      setDownloads(payload.files || []);
      setSuccessMessage("File pronti al download!");
    } catch (err) {
      setError(err.message || "Si è verificato un errore inatteso.");
    } finally {
      setIsProcessing(false);
    }
  };

  const resetAll = () => {
    setFiles([]);
    setDownloads([]);
    setError("");
    setSuccessMessage("");
  };

  return (
    <section className="input-file-wrapper">
      <div
        className={`input-file ${dragActive ? "drag-active" : ""}`}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <h2>DRAG & DROP</h2>
        <p>oppure</p>
        <div className="input-box">
          <p>SELEZIONA FILE</p>
        </div>
        <input
          ref={fileInputRef}
          id="hidden-file-input"
          type="file"
          multiple
          className="sr-only"
          onChange={handleChange}
        />
      </div>

      <div className="operation-selector">
        {operationOptions.map((option) => (
          <label
            key={option.value}
            className={`operation-card ${
              operation === option.value ? "selected" : ""
            }`}
          >
            <input
              type="radio"
              value={option.value}
              checked={operation === option.value}
              onChange={(event) => setOperation(event.target.value)}
            />
            <div>
              <h3>{option.label}</h3>
              <p>{option.helper}</p>
            </div>
          </label>
        ))}
      </div>

      {files.length > 0 && (
        <div className="file-list">
          <div className="file-list__header">
            <h3>File selezionati</h3>
            <button type="button" onClick={resetAll}>
              Svuota lista
            </button>
          </div>
          <ul>
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`}>
                <div>
                  <strong>{file.name}</strong>
                  <span>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                </div>
                <button type="button" onClick={() => removeFile(index)}>
                  Rimuovi
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="actions">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isProcessing || !files.length}
        >
          {isProcessing ? "Elaborazione in corso..." : "Avvia elaborazione"}
        </button>
      </div>

      {error && <p className="status status--error">{error}</p>}
      {successMessage && <p className="status status--success">{successMessage}</p>}

      {downloads.length > 0 && (
        <div className="results">
          <h3>Download</h3>
          <ul>
            {downloads.map((file) => (
              <li key={file.fileName}>
                <a href={file.url} target="_blank" rel="noopener noreferrer">
                  {file.originalName} → {file.fileName}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
