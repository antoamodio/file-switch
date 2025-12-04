import { NextResponse } from "next/server";
import path from "path";
import { promises as fs } from "fs";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import fluentFfmpeg from "fluent-ffmpeg";
import sharp from "sharp";
import { randomUUID } from "crypto";

export const runtime = "nodejs";

const uploadsDir = path.join(process.cwd(), "uploads");

fluentFfmpeg.setFfmpegPath(ffmpegInstaller.path);

const allowedExtensions = {
  convert: [".mod", ".mov", ".mpg", ".mpeg"],
  compress: [".mov", ".mp4", ".webm", ".mpg", ".mpeg"],
  compressImage: [".jpg", ".jpeg", ".png"],
};

const outputExtensions = {
  convert: ".mp4",
  compress: ".mp4",
  compressImage: ".jpg",
};

async function ensureUploadsDir() {
  try {
    await fs.mkdir(uploadsDir, { recursive: true });
  } catch (err) {
    console.error("Unable to prepare uploads directory", err);
    throw new Error("Server misconfiguration");
  }
}

function sanitizeBaseName(input) {
  if (!input) return "file";
  return input.replace(/[^a-z0-9-_]/gi, "_");
}

function buildOutputName(baseName, operationType) {
  const suffix =
    operationType === "compressImage"
      ? "_compressed"
      : operationType === "compress"
      ? "_compressed"
      : "_converted";
  return `${baseName}${suffix}_${Date.now()}${outputExtensions[operationType]}`;
}

async function saveTempFile(file, baseName, ext) {
  const tempName = `${baseName}_${randomUUID()}${ext}`;
  const tempPath = path.join(uploadsDir, tempName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(tempPath, buffer);
  return tempPath;
}

async function processVideo(operationType, inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    let command = fluentFfmpeg(inputPath).output(outputPath);

    if (operationType === "compress") {
      command = command
        .videoCodec("libx264")
        .audioCodec("aac")
        .outputOptions(["-crf", "28"]);
    } else if (operationType === "convert") {
      command = command
        .videoCodec("libx264")
        .audioCodec("aac")
        .outputOptions(["-movflags", "+faststart"]);
    }

    command
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .run();
  });
}

async function processImage(inputPath, outputPath) {
  await sharp(inputPath)
    .jpeg({ quality: 30, progressive: true, mozjpeg: true })
    .toFile(outputPath);
}

async function handleFile(file, operationType) {
  const originalName = file?.name || "upload";
  const ext = path.extname(originalName).toLowerCase();
  const baseName = sanitizeBaseName(path.basename(originalName, ext));
  const tempPath = await saveTempFile(file, baseName, ext);
  const outputFileName = buildOutputName(baseName, operationType);
  const outputPath = path.join(uploadsDir, outputFileName);

  try {
    if (operationType === "compressImage") {
      await processImage(tempPath, outputPath);
    } else {
      await processVideo(operationType, tempPath, outputPath);
    }
  } finally {
    await fs.unlink(tempPath).catch(() => {
      /* best effort cleanup */
    });
  }

  return {
    originalName,
    fileName: outputFileName,
    url: `/api/download/${encodeURIComponent(outputFileName)}`,
  };
}

export async function POST(request) {
  const formData = await request.formData();
  const operationType = formData.get("operationType");
  const normalizedOperation = typeof operationType === "string" ? operationType : "";

  if (!["convert", "compress", "compressImage"].includes(normalizedOperation)) {
    return NextResponse.json(
      { error: "Invalid or missing operation type." },
      { status: 400 },
    );
  }

  const uploadedFiles = formData.getAll("files").filter(Boolean);

  if (!uploadedFiles.length) {
    return NextResponse.json({ error: "Nessun file caricato." }, { status: 400 });
  }

  await ensureUploadsDir();

  for (const file of uploadedFiles) {
    const ext = path.extname(file?.name || "").toLowerCase();
    if (!allowedExtensions[normalizedOperation].includes(ext)) {
      return NextResponse.json(
        { error: `Formato non supportato per ${file?.name || "file"}.` },
        { status: 400 },
      );
    }
  }

  try {
    const results = [];
    for (const file of uploadedFiles) {
      const processed = await handleFile(file, normalizedOperation);
      results.push(processed);
    }

    return NextResponse.json({ files: results });
  } catch (err) {
    console.error("Processing error", err);
    return NextResponse.json(
      { error: "Errore durante l'elaborazione dei file." },
      { status: 500 },
    );
  }
}
