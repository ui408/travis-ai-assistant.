import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Check,
  MessageSquare,
  RefreshCw,
  Scan,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { HudScanResult } from '../types/jarvis';
import { MarkdownText } from './MarkdownText';

interface MarkHudScanPanelProps {
  userName: string;
  isOnline: boolean;
  offlineMode: boolean;
  scans: HudScanResult[];
  isSpeaking: boolean;
  onSaveScan: (scan: HudScanResult) => Promise<void>;
  onDeleteScan: (id: string) => Promise<void>;
  onSaveToVault: (title: string, content: string) => Promise<void>;
  onSendToChat: (prompt: string) => void;
  onSpeak: (text: string) => void;
  onStopSpeaking: () => void;
}

const SCAN_PRESETS = [
  {
    id: 'identify',
    label: 'Object & Properties',
    prompt:
      'Identify the main object/subject and list its key physical properties, category, material, visible markings/text, condition, and practical notes concisely.',
  },
  {
    id: 'ocr',
    label: 'Extract Text (OCR)',
    prompt: 'Transcribe all visible text, numbers, labels, or equations accurately, preserving structure.',
  },
  {
    id: 'code-math',
    label: 'Inspect Code / Math',
    prompt: 'Examine any code, equations, error messages, or technical diagrams shown and solve or review them.',
  },
  {
    id: 'troubleshoot',
    label: 'Diagnose & Advise',
    prompt: 'Inspect this scene or device for issues, setup details, or practical next steps.',
  },
] as const;

interface LocalImageTelemetry {
  width: number;
  height: number;
  brightnessLabel: string;
  luminancePct: number;
  contrast: number;
  hex: string;
  rgb: [number, number, number];
  barcodes: string[];
  compressedDataUrl: string;
  compressedMimeType: string;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue?: string; format?: string }>>;
}

async function prepareFastScanFrame(
  dataUrl: string,
  maxDim: number,
  quality: number
): Promise<LocalImageTelemetry> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = async () => {
      const w = img.naturalWidth || img.width || 1;
      const h = img.naturalHeight || img.height || 1;

      // 1. Compress frame for rapid < 2s vision upload
      const scale = Math.min(1, maxDim / Math.max(w, h));
      const outW = Math.max(1, Math.round(w * scale));
      const outH = Math.max(1, Math.round(h * scale));
      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const outCtx = outCanvas.getContext('2d');
      let compressedDataUrl = dataUrl;
      if (outCtx) {
        outCtx.drawImage(img, 0, 0, outW, outH);
        compressedDataUrl = outCanvas.toDataURL('image/jpeg', quality);
      }

      // 2. Sub-10ms local color, exposure & QR/barcode telemetry
      const sampleW = Math.min(64, outW);
      const sampleH = Math.min(64, outH);
      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = sampleW;
      sampleCanvas.height = sampleH;
      const sCtx = sampleCanvas.getContext('2d');

      let avgR = 128;
      let avgG = 128;
      let avgB = 128;
      let avgLum = 128;
      let contrast = 0;

      if (sCtx) {
        sCtx.drawImage(img, 0, 0, sampleW, sampleH);
        const data = sCtx.getImageData(0, 0, sampleW, sampleH).data;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let lumSum = 0;
        let lumSqSum = 0;
        const count = sampleW * sampleH;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          rSum += r;
          gSum += g;
          bSum += b;
          lumSum += lum;
          lumSqSum += lum * lum;
        }
        avgR = Math.round(rSum / count);
        avgG = Math.round(gSum / count);
        avgB = Math.round(bSum / count);
        avgLum = lumSum / count;
        contrast = Math.sqrt(Math.max(0, lumSqSum / count - avgLum * avgLum));
      }

      const barcodes: string[] = [];
      try {
        const BD = (window as unknown as { BarcodeDetector?: new () => BarcodeDetectorLike })
          .BarcodeDetector;
        if (BD) {
          const detector = new BD();
          const detected = await Promise.race([
            detector.detect(outCanvas),
            new Promise<Array<{ rawValue?: string; format?: string }>>((r) =>
              setTimeout(() => r([]), 120)
            ),
          ]);
          for (const item of detected) {
            if (item.rawValue) {
              barcodes.push(`${item.format || 'Code'}: ${item.rawValue}`);
            }
          }
        }
      } catch {
        // BarcodeDetector not available or unsupported format
      }

      const brightnessLabel =
        avgLum < 60
          ? 'Low-light / dark exposure'
          : avgLum > 185
            ? 'Bright / high-key exposure'
            : 'Balanced exposure';
      const hex = `#${[avgR, avgG, avgB].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;

      resolve({
        width: w,
        height: h,
        brightnessLabel,
        luminancePct: Math.round((avgLum / 255) * 100),
        contrast,
        hex,
        rgb: [avgR, avgG, avgB],
        barcodes,
        compressedDataUrl,
        compressedMimeType: 'image/jpeg',
      });
    };
    img.onerror = () => {
      resolve({
        width: 0,
        height: 0,
        brightnessLabel: 'Unknown',
        luminancePct: 0,
        contrast: 0,
        hex: '#000000',
        rgb: [0, 0, 0],
        barcodes: [],
        compressedDataUrl: dataUrl,
        compressedMimeType: 'image/jpeg',
      });
    };
    img.src = dataUrl;
  });
}

function formatLocalTelemetryMarkdown(
  t: LocalImageTelemetry,
  userPrompt: string,
  offlineOnly: boolean
): string {
  const lines = [
    offlineOnly
      ? `**On-Device Frame Telemetry** (Offline Mode active)`
      : `**On-Device Pre-Scan Telemetry**`,
    `- **Resolution**: ${t.width} × ${t.height} px`,
    `- **Exposure**: ${t.brightnessLabel} (${t.luminancePct}% mean luminance, contrast σ = ${t.contrast.toFixed(1)})`,
    `- **Dominant Average Tone**: \`${t.hex}\` (RGB ${t.rgb[0]}, ${t.rgb[1]}, ${t.rgb[2]})`,
  ];
  if (t.barcodes.length > 0) {
    lines.push(`- **Detected QR / Barcodes**: ${t.barcodes.join(' · ')}`);
  }
  if (offlineOnly) {
    lines.push(
      '',
      `Switch **Offline Mode: Off** while online to run full Gemini multimodal recognition for your prompt: *"${userPrompt}"*.`
    );
  }
  return lines.join('\n');
}

export const MarkHudScanPanel: React.FC<MarkHudScanPanelProps> = ({
  userName,
  isOnline,
  offlineMode,
  scans,
  isSpeaking,
  onSaveScan,
  onDeleteScan,
  onSaveToVault,
  onSendToChat,
  onSpeak,
  onStopSpeaking,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);

  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [capturedMimeType, setCapturedMimeType] = useState<string>('image/jpeg');
  const [scanPrompt, setScanPrompt] = useState<string>(SCAN_PRESETS[0].prompt);
  const [scanMode, setScanMode] = useState<'turbo' | 'deep'>('turbo');
  const [isScanning, setIsScanning] = useState(false);
  const [scanElapsedMs, setScanElapsedMs] = useState<number>(0);
  const [instantTelemetry, setInstantTelemetry] = useState<LocalImageTelemetry | null>(null);
  const [analysisText, setAnalysisText] = useState<string>('');
  const [engineUsed, setEngineUsed] = useState<string>('');
  const [savedVaultToast, setSavedVaultToast] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setVideoDims(null);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      setCameraError(null);
      stopCamera();

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Live camera capture is unavailable in this browser. You can upload an image file below.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
        setCapturedDataUrl(null);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Camera permission was denied.';
        setCameraError(`${msg} You can still upload any image file to scan.`);
      }
    },
    [facingMode, stopCamera]
  );

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      stopCamera();
    };
  }, [stopCamera]);

  const handleFlipCamera = useCallback(() => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      void startCamera(next);
    }
  }, [facingMode, cameraActive, startCamera]);

  const runVisionScan = useCallback(
    async (
      dataUrl: string,
      _mimeType: string,
      customPrompt?: string,
      modeOverride?: 'turbo' | 'deep'
    ) => {
      activeAbortRef.current?.abort();
      const abortController = new AbortController();
      activeAbortRef.current = abortController;

      const effectiveMode = modeOverride ?? scanMode;
      const promptToUse = (customPrompt ?? scanPrompt).trim() || SCAN_PRESETS[0].prompt;
      const startTime = performance.now();

      setIsScanning(true);
      setScanElapsedMs(0);
      setAnalysisText('');
      setSavedVaultToast(false);

      const timerInterval = window.setInterval(() => {
        setScanElapsedMs(Math.round(performance.now() - startTime));
      }, 60);

      // Step 1 (< 15ms): Compress payload (640px @ 0.72 for Turbo, 1024px @ 0.84 for Deep) + instant local telemetry
      const telemetry = await prepareFastScanFrame(
        dataUrl,
        effectiveMode === 'turbo' ? 640 : 1024,
        effectiveMode === 'turbo' ? 0.72 : 0.84
      );
      if (abortController.signal.aborted) {
        window.clearInterval(timerInterval);
        return;
      }
      setInstantTelemetry(telemetry);

      const canUseCloud = isOnline && !offlineMode;
      const promptWithBarcodes =
        telemetry.barcodes.length > 0
          ? `${promptToUse}\n(Browser detected barcodes/QR: ${telemetry.barcodes.join('; ')})`
          : promptToUse;

      let firstByteTimer: number | undefined;
      let receivedFirstByte = false;

      try {
        if (canUseCloud) {
          const base64 = telemetry.compressedDataUrl.split(',')[1] ?? dataUrl.split(',')[1] ?? '';
          firstByteTimer = window.setTimeout(() => {
            if (!receivedFirstByte) {
              abortController.abort();
            }
          }, effectiveMode === 'turbo' ? 5000 : 12000);

          const res = await fetch('/api/jarvis/vision', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: abortController.signal,
            body: JSON.stringify({
              imageBase64: base64,
              mimeType: telemetry.compressedMimeType,
              prompt: promptWithBarcodes,
              userName,
              mode: effectiveMode,
            }),
          });

          if (!res.ok || !res.body) {
            const payload = await res.json().catch(() => ({}));
            throw new Error(payload.error || `Vision scan failed (${res.status})`);
          }

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let fullText = '';
          let wasCached = false;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            receivedFirstByte = true;
            if (firstByteTimer) {
              window.clearTimeout(firstByteTimer);
              firstByteTimer = undefined;
            }
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith('data: ')) continue;
              try {
                const evt = JSON.parse(trimmed.slice(6)) as {
                  delta?: string;
                  cached?: boolean;
                  error?: string;
                };
                if (evt.error) throw new Error(evt.error);
                if (evt.cached) wasCached = true;
                if (evt.delta) {
                  fullText += evt.delta;
                  setAnalysisText(fullText);
                }
              } catch (e) {
                if (e instanceof Error && e.message !== 'Unexpected end of JSON input') {
                  throw e;
                }
              }
            }
          }

          const finalOutput = fullText.trim();
          if (finalOutput) {
            const totalMs = Math.round(performance.now() - startTime);
            const engineLabel = wasCached
              ? `Mark HUD Instant Cache · ${(totalMs / 1000).toFixed(2)}s`
              : effectiveMode === 'turbo'
                ? `Mark HUD Turbo · ${(totalMs / 1000).toFixed(2)}s`
                : `Mark HUD Deep · ${(totalMs / 1000).toFixed(2)}s`;
            setEngineUsed(engineLabel);
            setScanElapsedMs(totalMs);
            await onSaveScan({
              id: `scan-${Date.now()}`,
              imageDataUrl: telemetry.compressedDataUrl || dataUrl,
              prompt: promptToUse,
              analysis: finalOutput,
              engineLabel,
              timestamp: Date.now(),
            });
          }
          return;
        }
      } catch {
        if (abortController.signal.aborted && activeAbortRef.current !== abortController) {
          return;
        }
        // Fall through cleanly to instant on-device Canvas inspection
      } finally {
        if (firstByteTimer) window.clearTimeout(firstByteTimer);
        window.clearInterval(timerInterval);
        setIsScanning(false);
      }

      if (activeAbortRef.current !== abortController) return;

      const localMs = Math.round(performance.now() - startTime);
      const localLabel = `On-Device Telemetry · ${(localMs / 1000).toFixed(2)}s`;
      setEngineUsed(localLabel);
      setScanElapsedMs(localMs);
      const localSummary = formatLocalTelemetryMarkdown(telemetry, promptToUse, true);
      setAnalysisText(localSummary);
      await onSaveScan({
        id: `scan-${Date.now()}`,
        imageDataUrl: telemetry.compressedDataUrl || dataUrl,
        prompt: promptToUse,
        analysis: localSummary,
        engineLabel: localLabel,
        timestamp: Date.now(),
      });
    },
    [isOnline, offlineMode, onSaveScan, scanMode, scanPrompt, userName]
  );

  const handleCaptureFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const maxDim = scanMode === 'turbo' ? 640 : 1024;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', scanMode === 'turbo' ? 0.74 : 0.85);
    setCapturedDataUrl(dataUrl);
    setCapturedMimeType('image/jpeg');
    void runVisionScan(dataUrl, 'image/jpeg');
  }, [runVisionScan, scanMode]);

  const handleUploadImage = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result) return;
        stopCamera();
        setCapturedDataUrl(result);
        setCapturedMimeType(file.type || 'image/jpeg');
        void runVisionScan(result, file.type || 'image/jpeg');
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    },
    [runVisionScan, stopCamera]
  );

  const handleSaveResultToVault = useCallback(async () => {
    if (!analysisText.trim()) return;
    await onSaveToVault(
      `HUD Scan · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      `Prompt: ${scanPrompt}\n\n${analysisText}`
    );
    setSavedVaultToast(true);
    setTimeout(() => setSavedVaultToast(false), 2500);
  }, [analysisText, onSaveToVault, scanPrompt]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--j-border)] pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100 text-balance">
            Visual Vision &amp; Camera Scanner (Mark HUD Scan)
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Point your device camera or upload an image to read text, inspect code or equations, identify objects, and troubleshoot hardware in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadImage}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-surface)] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Image
          </button>

          {cameraActive ? (
            <button
              type="button"
              onClick={stopCamera}
              className="flex items-center gap-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-surface)] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <CameraOff className="w-3.5 h-3.5" />
              Stop Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startCamera(facingMode)}
              className="flex items-center gap-2 rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Start Camera
            </button>
          )}
        </div>
      </div>

      {cameraError && (
        <div className="rounded-xl border border-[var(--j-accent-border)] bg-[var(--j-accent-soft)] px-4 py-3 text-xs text-slate-200">
          {cameraError}
        </div>
      )}

      {/* Main Split: Viewfinder / Frame Preview + Analysis Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: HUD Viewfinder */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[var(--j-border)] bg-[#06090F]">
            {capturedDataUrl ? (
              <img
                src={capturedDataUrl}
                alt="Captured visual scan frame"
                className="h-full w-full object-contain"
              />
            ) : (
              <video
                ref={videoRef}
                playsInline
                muted
                onLoadedMetadata={() => {
                  if (videoRef.current) {
                    setVideoDims({
                      w: videoRef.current.videoWidth,
                      h: videoRef.current.videoHeight,
                    });
                  }
                }}
                className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
            )}

            {!cameraActive && !capturedDataUrl && (
              <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center space-y-3">
                <Scan className="w-10 h-10 text-[var(--j-accent)] opacity-85" />
                <div className="space-y-1 max-w-sm">
                  <div className="text-sm font-medium text-slate-200">
                    Camera viewfinder is standing by
                  </div>
                  <p className="text-xs text-slate-400">
                    Start your live camera for HUD targeting or upload any screenshot, document, equation, or photo.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void startCamera(facingMode)}
                    className="rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors cursor-pointer"
                  >
                    Enable Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-[var(--j-border)] bg-[var(--j-surface)] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors cursor-pointer"
                  >
                    Choose Image File
                  </button>
                </div>
              </div>
            )}

            {/* Crisp Vector HUD Targeting Overlay */}
            {(cameraActive || capturedDataUrl) && (
              <svg
                viewBox="0 0 640 360"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                {/* Outer corner brackets */}
                <path
                  d="M24 62 L24 24 L62 24 M578 24 L616 24 L616 62 M24 298 L24 336 L62 336 M578 336 L616 336 L616 298"
                  fill="none"
                  stroke="var(--j-accent)"
                  strokeWidth="2.5"
                  strokeOpacity="0.85"
                />
                {/* Center optical reticle */}
                <circle
                  cx="320"
                  cy="180"
                  r="42"
                  fill="none"
                  stroke="var(--j-accent)"
                  strokeWidth="1.2"
                  strokeDasharray="8 6"
                  strokeOpacity="0.65"
                />
                <path
                  d="M320 126 L320 138 M320 222 L320 234 M266 180 L278 180 M362 180 L374 180"
                  fill="none"
                  stroke="var(--j-accent)"
                  strokeWidth="1.5"
                  strokeOpacity="0.75"
                />
              </svg>
            )}

            {/* Bottom measured frame controls bar */}
            {(cameraActive || capturedDataUrl) && (
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-mono text-slate-200 tabular-nums">
                  <span>{capturedDataUrl ? 'Captured Frame' : 'Live Feed'}</span>
                  {videoDims && !capturedDataUrl && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {videoDims.w}×{videoDims.h}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {cameraActive && !capturedDataUrl && (
                    <>
                      <button
                        type="button"
                        onClick={handleFlipCamera}
                        className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/55 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-black/75 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Switch Camera
                      </button>
                      <button
                        type="button"
                        onClick={handleCaptureFrame}
                        disabled={isScanning}
                        className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        <Scan className="w-3.5 h-3.5" />
                        Capture &amp; Scan
                      </button>
                    </>
                  )}

                  {capturedDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setCapturedDataUrl(null);
                        if (!cameraActive) void startCamera(facingMode);
                      }}
                      className="rounded-lg border border-white/15 bg-black/55 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-black/75 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Retake Live
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Scan Mode Presets & Custom Prompt */}
          <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[var(--j-border)]">
              <span className="text-xs font-medium text-slate-400">Scan Speed Engine</span>
              <div className="flex items-center gap-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setScanMode('turbo');
                    if (capturedDataUrl) {
                      void runVisionScan(capturedDataUrl, capturedMimeType, scanPrompt, 'turbo');
                    }
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    scanMode === 'turbo'
                      ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)] font-semibold'
                      : 'text-slate-300 hover:text-slate-100'
                  }`}
                >
                  Turbo (&le; 2s)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScanMode('deep');
                    if (capturedDataUrl) {
                      void runVisionScan(capturedDataUrl, capturedMimeType, scanPrompt, 'deep');
                    }
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    scanMode === 'deep'
                      ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)] font-semibold'
                      : 'text-slate-300 hover:text-slate-100'
                  }`}
                >
                  Deep Detail
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SCAN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setScanPrompt(preset.prompt);
                    if (capturedDataUrl) {
                      void runVisionScan(capturedDataUrl, capturedMimeType, preset.prompt);
                    }
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    scanPrompt === preset.prompt
                      ? 'bg-[var(--j-surface-hover)] text-[var(--j-accent-text)] border border-[var(--j-accent-border)]'
                      : 'border border-[var(--j-border)] bg-[var(--j-input)] text-slate-300 hover:text-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (capturedDataUrl) {
                  void runVisionScan(capturedDataUrl, capturedMimeType);
                } else if (cameraActive) {
                  handleCaptureFrame();
                }
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={scanPrompt}
                onChange={(e) => setScanPrompt(e.target.value)}
                placeholder="Ask what to inspect in this frame..."
                className="flex-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--j-accent)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isScanning || (!capturedDataUrl && !cameraActive)}
                className="rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors disabled:opacity-45 whitespace-nowrap cursor-pointer tabular-nums"
              >
                {isScanning ? `${(scanElapsedMs / 1000).toFixed(1)}s...` : 'Scan Now'}
              </button>
            </form>
          </div>
        </div>

        {/* Right: Scan Analysis Panel */}
        <div className="lg:col-span-5 rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--j-border)] pb-3">
            <div className="space-y-0.5 min-w-0">
              <h2 className="text-sm font-semibold text-slate-100">Scan Intelligence</h2>
              <div className="text-xs text-slate-400 truncate tabular-nums">
                {isScanning
                  ? `Scanning (${scanMode === 'turbo' ? 'Turbo' : 'Deep'}) · ${(scanElapsedMs / 1000).toFixed(2)}s`
                  : engineUsed ||
                    (isOnline && !offlineMode ? 'Turbo Vision Ready (< 2s)' : 'Offline Telemetry Ready')}
              </div>
            </div>

            {analysisText && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => (isSpeaking ? onStopSpeaking() : onSpeak(analysisText))}
                  className="flex items-center gap-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-1.5 text-xs text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[var(--j-accent)]" />
                  {isSpeaking ? 'Stop' : 'Speak'}
                </button>
              </div>
            )}
          </div>

          {instantTelemetry && (
            <div className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-[11px] text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
              <span>{instantTelemetry.width}×{instantTelemetry.height}px</span>
              <span>{instantTelemetry.luminancePct}% lum</span>
              <span>{instantTelemetry.hex}</span>
              {instantTelemetry.barcodes.length > 0 && (
                <span className="text-[var(--j-accent-text)]">
                  {instantTelemetry.barcodes[0]}
                </span>
              )}
            </div>
          )}

          {analysisText ? (
            <div className="space-y-4">
              <div className="max-h-[340px] overflow-y-auto pr-1">
                <MarkdownText content={analysisText} />
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--j-border)] pt-3">
                <button
                  type="button"
                  onClick={() => void handleSaveResultToVault()}
                  className="flex items-center gap-1.5 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-[var(--j-accent)]" />
                  {savedVaultToast ? 'Saved to Vault' : 'Save to Vault'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendToChat(
                      `Follow up on my Mark HUD Scan (${scanPrompt}):\n\n${analysisText}`
                    )
                  }
                  className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Discuss in Chat
                </button>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-400">
              {isScanning
                ? `Locking visual properties... ${(scanElapsedMs / 1000).toFixed(2)}s`
                : 'Capture a camera frame or upload an image to view structured properties and analysis here.'}
            </div>
          )}
        </div>
      </div>

      {/* Recent Scans History */}
      {scans.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-slate-300">
            Recent Visual Scans · {scans.length} saved
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scans.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="flex gap-3.5 rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-3.5"
              >
                <img
                  src={item.imageDataUrl}
                  alt={item.prompt}
                  className="h-20 w-24 rounded-lg object-cover border border-[var(--j-border)] shrink-0 bg-black"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCapturedDataUrl(item.imageDataUrl);
                        setScanPrompt(item.prompt);
                        setAnalysisText(item.analysis);
                        setEngineUsed(item.engineLabel);
                      }}
                      className="text-left text-xs font-semibold text-slate-100 hover:text-[var(--j-accent-text)] line-clamp-1 cursor-pointer"
                    >
                      {item.prompt}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteScan(item.id)}
                      aria-label="Delete scan"
                      className="text-slate-500 hover:text-rose-400 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-xs text-slate-400 line-clamp-2">{item.analysis}</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {item.engineLabel} · {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
