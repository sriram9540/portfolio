import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Eye,
  ImagePlus,
  Loader2,
  MousePointer2,
  Paintbrush,
  RotateCcw,
  Scissors,
  Sparkles,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PortraitOverride, ProfileData } from '../types';
import {
  CutoutOptions,
  DEFAULT_CUTOUT_OPTIONS,
  PreparedCutoutSession,
  drawCutoutToCanvas,
  preparePersonCutoutSession,
  renderCutoutFromSession,
} from '../utils/personCutout';
import { BrushMode, paintBrushStroke } from '../utils/personCutoutMath';

interface PortraitCutoutStudioProps {
  profile: ProfileData;
  activePortraitUrl: string;
  portraitOverride: PortraitOverride | null;
  onSave: (next: PortraitOverride) => Promise<void>;
  onReset: () => Promise<void>;
}

type ToolMode = 'view' | BrushMode;
type BackdropKey = 'checker' | 'ink' | 'cream' | 'accent';

const CHECKER_STYLE: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.18) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.18) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.18) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.18) 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
};

const MAX_UNDO = 20;

export function PortraitCutoutStudio({
  profile,
  activePortraitUrl,
  portraitOverride,
  onSave,
  onReset,
}: PortraitCutoutStudioProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const editCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const manualOffsetRef = useRef<Float32Array | null>(null);
  const undoStackRef = useRef<Float32Array[]>([]);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const isDrawingRef = useRef(false);

  const [dragActive, setDragActive] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [session, setSession] = useState<PreparedCutoutSession | null>(null);
  const [options, setOptions] = useState<CutoutOptions>(DEFAULT_CUTOUT_OPTIONS);
  const [cutoutUrl, setCutoutUrl] = useState<string>('');
  const [meta, setMeta] = useState<{
    width: number;
    height: number;
    bytes: number;
    personDetected: boolean;
  } | null>(null);

  // Manual brush & view controls
  const [tool, setTool] = useState<ToolMode>('view');
  const [brushSize, setBrushSize] = useState(32);
  const [brushStrength, setBrushStrength] = useState(1);
  const [softBrush, setSoftBrush] = useState(true);
  const [showGhostOriginal, setShowGhostOriginal] = useState(true);
  const [backdrop, setBackdrop] = useState<BackdropKey>('checker');
  const [zoom, setZoom] = useState<1 | 1.75 | 2.5>(1);
  const [undoCount, setUndoCount] = useState(0);
  const [hasManualEdits, setHasManualEdits] = useState(false);

  // Live brush cursor state
  const [cursorInfo, setCursorInfo] = useState<{
    visible: boolean;
    x: number;
    y: number;
    displayDiameter: number;
  }>({ visible: false, x: 0, y: 0, displayDiameter: 32 });

  const [heroScale, setHeroScale] = useState<number>(portraitOverride?.scale ?? 1.04);
  const [heroOffsetY, setHeroOffsetY] = useState<number>(portraitOverride?.offsetY ?? 0);

  useEffect(() => {
    if (!session) {
      setHeroScale(portraitOverride?.scale ?? 1.04);
      setHeroOffsetY(portraitOverride?.offsetY ?? 0);
    }
  }, [portraitOverride, session]);

  const rebuildExportedCutout = useCallback(
    (sess: PreparedCutoutSession, opts: CutoutOptions) => {
      try {
        const rendered = renderCutoutFromSession(sess, opts, manualOffsetRef.current, false);
        setCutoutUrl(rendered.dataUrl);
        setMeta({
          width: rendered.width,
          height: rendered.height,
          bytes: rendered.bytes,
          personDetected: rendered.personDetected,
        });
        if (!rendered.personDetected) {
          setErrorMsg('No person clearly detected — try lowering Edge Threshold or use Restore.');
        } else {
          setErrorMsg('');
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to render cutout.');
      }
    },
    [],
  );

  // Re-draw canvas immediately and refresh mini hero preview when auto sliders change
  useEffect(() => {
    if (!session) return;
    if (editCanvasRef.current) {
      drawCutoutToCanvas(editCanvasRef.current, session, options, manualOffsetRef.current);
    }
    const timer = window.setTimeout(() => rebuildExportedCutout(session, options), 40);
    return () => window.clearTimeout(timer);
  }, [session, options, rebuildExportedCutout]);

  const handleUndo = useCallback(() => {
    if (!session || undoStackRef.current.length === 0) return;
    const previous = undoStackRef.current.pop();
    if (!previous) return;
    manualOffsetRef.current = previous;
    setUndoCount(undoStackRef.current.length);
    setHasManualEdits(undoStackRef.current.length > 0);
    if (editCanvasRef.current) {
      drawCutoutToCanvas(editCanvasRef.current, session, options, manualOffsetRef.current);
    }
    rebuildExportedCutout(session, options);
  }, [options, rebuildExportedCutout, session]);

  const handleClearManualEdits = useCallback(() => {
    if (!session) return;
    if (manualOffsetRef.current) {
      undoStackRef.current.push(new Float32Array(manualOffsetRef.current));
      if (undoStackRef.current.length > MAX_UNDO) undoStackRef.current.shift();
      setUndoCount(undoStackRef.current.length);
      manualOffsetRef.current.fill(0);
    }
    setHasManualEdits(false);
    if (editCanvasRef.current) {
      drawCutoutToCanvas(editCanvasRef.current, session, options, manualOffsetRef.current);
    }
    rebuildExportedCutout(session, options);
    setStatusMsg('Manual brush strokes cleared — keeping auto-edge settings.');
  }, [options, rebuildExportedCutout, session]);

  // Ctrl/Cmd+Z undo shortcut while editing a session
  useEffect(() => {
    if (!session) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, session]);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setErrorMsg('');
    setProcessing(true);
    setStatusMsg('Preparing image…');
    try {
      const prepared = await preparePersonCutoutSession(file, setStatusMsg);
      manualOffsetRef.current = new Float32Array(prepared.width * prepared.height);
      undoStackRef.current = [];
      setUndoCount(0);
      setHasManualEdits(false);
      setZoom(1);
      setTool('view');
      setOptions(DEFAULT_CUTOUT_OPTIONS);
      setSession(prepared);
      setStatusMsg(
        prepared.modelName === 'multiclass'
          ? 'HD 6-class cutout ready with RGB edge-snapping. Refine edges or paint Erase / Restore.'
          : 'Person cutout ready. Refine edges or paint Erase / Restore.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not segment the person from this photo. Check internet access and retry.',
      );
      setStatusMsg('');
    } finally {
      setProcessing(false);
    }
  };

  const getCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = editCanvasRef.current;
    if (!canvas || !session) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = session.width / Math.max(1, rect.width);
    const scaleY = session.height / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
      rect,
      scaleX,
    };
  };

  const updateCursorOverlay = (clientX: number, clientY: number) => {
    const canvas = editCanvasRef.current;
    const vp = viewportRef.current;
    if (!canvas || !vp || !session || tool === 'view') {
      setCursorInfo((c) => (c.visible ? { ...c, visible: false } : c));
      return;
    }
    const cRect = canvas.getBoundingClientRect();
    const vRect = vp.getBoundingClientRect();
    const pxRatio = cRect.width / Math.max(1, session.width);
    setCursorInfo({
      visible: true,
      x: clientX - vRect.left,
      y: clientY - vRect.top,
      displayDiameter: Math.max(8, brushSize * 2 * pxRatio),
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!session || tool === 'view' || !manualOffsetRef.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    // Save snapshot for Undo before beginning stroke
    undoStackRef.current.push(new Float32Array(manualOffsetRef.current));
    if (undoStackRef.current.length > MAX_UNDO) undoStackRef.current.shift();
    setUndoCount(undoStackRef.current.length);

    const pt = getCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;
    isDrawingRef.current = true;
    lastPointRef.current = { x: pt.x, y: pt.y };

    paintBrushStroke(
      manualOffsetRef.current,
      session.width,
      session.height,
      pt.x,
      pt.y,
      pt.x,
      pt.y,
      brushSize,
      brushStrength,
      tool,
      softBrush,
    );
    if (editCanvasRef.current) {
      drawCutoutToCanvas(editCanvasRef.current, session, options, manualOffsetRef.current);
    }
    updateCursorOverlay(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    updateCursorOverlay(e.clientX, e.clientY);
    if (!isDrawingRef.current || !session || tool === 'view' || !manualOffsetRef.current) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;
    const prev = lastPointRef.current || { x: pt.x, y: pt.y };
    paintBrushStroke(
      manualOffsetRef.current,
      session.width,
      session.height,
      prev.x,
      prev.y,
      pt.x,
      pt.y,
      brushSize,
      brushStrength,
      tool,
      softBrush,
    );
    lastPointRef.current = { x: pt.x, y: pt.y };
    if (editCanvasRef.current) {
      drawCutoutToCanvas(editCanvasRef.current, session, options, manualOffsetRef.current);
    }
  };

  const finishStroke = () => {
    if (!isDrawingRef.current || !session) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    setHasManualEdits(true);
    rebuildExportedCutout(session, options);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  const handleSave = async () => {
    const targetUrl = cutoutUrl || portraitOverride?.dataUrl;
    if (!targetUrl) return;
    setSaving(true);
    setErrorMsg('');
    try {
      await onSave({
        dataUrl: targetUrl,
        scale: heroScale,
        offsetY: heroOffsetY,
      });
      setSession(null);
      setCutoutUrl('');
      setMeta(null);
      manualOffsetRef.current = null;
      undoStackRef.current = [];
      setUndoCount(0);
      setHasManualEdits(false);
      setStatusMsg('Saved live to your intro hero, About page, and social card.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save portrait.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setErrorMsg('');
    try {
      await onReset();
      setSession(null);
      setCutoutUrl('');
      setMeta(null);
      manualOffsetRef.current = null;
      undoStackRef.current = [];
      setUndoCount(0);
      setHasManualEdits(false);
      setHeroScale(1.04);
      setHeroOffsetY(0);
      setStatusMsg('Restored original default cutout portrait.');
    } finally {
      setResetting(false);
    }
  };

  const handleDownloadPng = () => {
    if (!session) return;
    const png = renderCutoutFromSession(session, options, manualOffsetRef.current, true);
    const a = document.createElement('a');
    a.href = png.dataUrl;
    a.download = `intro-portrait-cutout-${Date.now()}.png`;
    a.click();
  };

  const previewImg = cutoutUrl || activePortraitUrl;
  const hasFramingChanges =
    Boolean(portraitOverride) &&
    (Math.abs(heroScale - (portraitOverride?.scale ?? 1.04)) > 0.005 ||
      heroOffsetY !== (portraitOverride?.offsetY ?? 0));

  const backdropStyle: React.CSSProperties =
    backdrop === 'checker'
      ? CHECKER_STYLE
      : backdrop === 'ink'
        ? { backgroundColor: '#111111' }
        : backdrop === 'cream'
          ? { backgroundColor: '#F7F5F0' }
          : { backgroundColor: 'var(--red)' };

  return (
    <div className="paper-card rounded-2xl p-6 sm:p-8 space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 micro-label text-[var(--red)]">
            <Scissors size={13} /> HD Multi-Class Cutout + Manual Brush Editor
          </p>
          <h2 className="font-display text-2xl sm:text-3xl uppercase text-[var(--ink)]">
            Intro Hero Portrait Studio
          </h2>
          <p className="text-xs text-[var(--muted)] max-w-xl">
            Upload any photo — AI separates hair, face, and clothes with RGB edge-snapping, then
            fine-tune edges or paint directly with <strong>Erase</strong> / <strong>Restore</strong>{' '}
            brushes before placing yourself in front of the hero name.
          </p>
        </div>
        {portraitOverride && (
          <button
            type="button"
            disabled={resetting}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--hairline)] micro-label text-[var(--muted)] hover:border-[var(--red)] hover:text-[var(--red)] transition-colors shrink-0 disabled:opacity-50"
          >
            <RotateCcw size={12} /> {resetting ? 'Restoring…' : 'Restore Default'}
          </button>
        )}
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border-2 border-dashed p-5 sm:p-6 text-center transition-colors ${
          dragActive
            ? 'border-[var(--red)] bg-[var(--red)]/5'
            : 'border-[var(--hairline)] bg-[var(--bg)]/60 hover:border-[var(--red)]/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="hidden"
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {processing ? (
          <div className="flex flex-col items-center gap-3 py-2">
            <Loader2 size={28} className="animate-spin text-[var(--red)]" />
            <p className="micro-label text-[var(--ink)]">{statusMsg || 'Processing photo…'}</p>
            <p className="text-[11px] text-[var(--muted)]">
              Running 6-class person segmentation + edge-aware bilateral refinement locally.
            </p>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-left">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-[var(--red)]/12 text-[var(--red)] flex items-center justify-center shrink-0">
                <ImagePlus size={20} />
              </div>
              <div>
                <p className="font-bold text-sm text-[var(--ink)]">
                  {session ? 'Upload a different photo' : 'Drop a portrait photo here, or upload'}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  JPG, PNG, or WebP · Multi-class AI separates hair, face, skin & clothes cleanly
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#141414] text-[#F7F5F0] dark:bg-[#F7F5F0] dark:text-[#141414] micro-label hover:bg-[var(--red)] hover:text-white transition-colors shrink-0"
            >
              <Upload size={13} /> {session ? 'Replace Photo' : 'Choose Photo & Auto-Crop'}
            </button>
          </div>
        )}
      </div>

      {statusMsg && !processing && (
        <p className="text-xs font-mono-code text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
          <Sparkles size={13} /> {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p
          role="alert"
          className="text-xs text-[var(--red)] bg-[var(--red)]/10 border border-[var(--red)]/25 rounded-lg px-3.5 py-2.5"
        >
          {errorMsg}
        </p>
      )}

      {/* Manual Brush Toolbar (visible once a photo is loaded) */}
      {session && (
        <div className="rounded-xl border border-[var(--hairline)] bg-[var(--bg)] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTool('view')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full micro-label border transition-colors ${
                  tool === 'view'
                    ? 'bg-[#141414] text-[#F7F5F0] border-[#141414] dark:bg-[#F7F5F0] dark:text-[#141414]'
                    : 'border-[var(--hairline)] text-[var(--muted)] hover:border-[var(--ink)]/40'
                }`}
              >
                <MousePointer2 size={12} /> Inspect
              </button>
              <button
                type="button"
                onClick={() => setTool('erase')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full micro-label border transition-colors ${
                  tool === 'erase'
                    ? 'bg-[var(--red)] text-white border-[var(--red)]'
                    : 'border-[var(--hairline)] text-[var(--muted)] hover:border-[var(--red)] hover:text-[var(--red)]'
                }`}
              >
                <Eraser size={12} /> Erase BG
              </button>
              <button
                type="button"
                onClick={() => setTool('restore')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full micro-label border transition-colors ${
                  tool === 'restore'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'border-[var(--hairline)] text-[var(--muted)] hover:border-emerald-600 hover:text-emerald-600'
                }`}
              >
                <Paintbrush size={12} /> Restore Person
              </button>

              <div className="h-5 w-[1px] bg-[var(--hairline)] mx-1 hidden sm:block" />

              <button
                type="button"
                disabled={undoCount === 0}
                onClick={handleUndo}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[var(--hairline)] micro-label text-[var(--muted)] hover:border-[var(--ink)] disabled:opacity-40"
                title="Undo (Ctrl+Z)"
              >
                <Undo2 size={12} /> Undo {undoCount > 0 ? `(${undoCount})` : ''}
              </button>
              {hasManualEdits && (
                <button
                  type="button"
                  onClick={handleClearManualEdits}
                  className="px-2.5 py-1.5 rounded-full micro-label text-[var(--muted)] hover:text-[var(--red)]"
                >
                  Clear Strokes
                </button>
              )}
            </div>

            {/* Backdrop & Zoom */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] px-2 py-1">
                {(
                  [
                    { id: 'checker', label: 'Grid', cls: 'bg-neutral-300' },
                    { id: 'ink', label: 'Dark', cls: 'bg-[#111111]' },
                    { id: 'cream', label: 'Light', cls: 'bg-[#F7F5F0]' },
                    { id: 'accent', label: 'Accent', cls: 'bg-[var(--red)]' },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBackdrop(b.id)}
                    aria-label={`${b.label} backdrop`}
                    title={`${b.label} backdrop`}
                    className={`w-5 h-5 rounded-full border transition-transform ${b.cls} ${
                      backdrop === b.id
                        ? 'scale-110 ring-2 ring-[var(--red)] ring-offset-1 border-white'
                        : 'border-black/20 opacity-75 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>

              <div className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] px-2 py-0.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => (z === 2.5 ? 1.75 : 1))}
                  className="p-1 text-[var(--muted)] hover:text-[var(--ink)]"
                  aria-label="Zoom out"
                >
                  <ZoomOut size={13} />
                </button>
                <span className="font-mono-code text-[10px] w-8 text-center">{zoom}×</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => (z === 1 ? 1.75 : 2.5))}
                  className="p-1 text-[var(--muted)] hover:text-[var(--ink)]"
                  aria-label="Zoom in"
                >
                  <ZoomIn size={13} />
                </button>
              </div>
            </div>
          </div>

          {tool !== 'view' && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-[var(--hairline)] items-center">
              <SliderControl
                label="Brush Size"
                value={brushSize}
                min={6}
                max={120}
                step={1}
                display={`${brushSize}px`}
                onChange={setBrushSize}
              />
              <SliderControl
                label="Brush Strength"
                value={brushStrength}
                min={0.15}
                max={1}
                step={0.05}
                display={`${Math.round(brushStrength * 100)}%`}
                onChange={setBrushStrength}
              />
              <label className="flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={softBrush}
                  onChange={(e) => setSoftBrush(e.target.checked)}
                  className="accent-[var(--red)]"
                />
                <span>Soft feathered brush</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showGhostOriginal}
                  onChange={(e) => setShowGhostOriginal(e.target.checked)}
                  className="accent-emerald-600"
                />
                <Eye size={12} className="text-[var(--muted)]" />
                <span>Ghost original guide</span>
              </label>
            </div>
          )}
        </div>
      )}

      {/* Dual Preview Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Interactive Editing Canvas */}
        <div className="lg:col-span-7 rounded-xl border border-[var(--hairline)] overflow-hidden bg-[var(--bg)]">
          <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--hairline)]">
            <span className="micro-label text-[var(--muted)]">
              {session
                ? tool === 'erase'
                  ? 'Painting Erase — Drag over background to remove'
                  : tool === 'restore'
                    ? 'Painting Restore — Drag over faded photo to bring back'
                    : 'Cutout Inspector'
                : 'Current Active Portrait'}
            </span>
            {meta && (
              <span className="font-mono-code text-[10px] text-[var(--muted)]">
                {meta.width}×{meta.height} · {Math.round(meta.bytes / 1024)} KB
              </span>
            )}
          </div>

          <div
            ref={viewportRef}
            className="relative h-[380px] sm:h-[430px] overflow-auto flex items-center justify-center p-2"
            style={backdropStyle}
            onPointerLeave={() => {
              setCursorInfo((c) => ({ ...c, visible: false }));
              finishStroke();
            }}
          >
            {session ? (
              <div
                className="relative inline-flex items-center justify-center shrink-0"
                style={{
                  width: `${zoom * 100}%`,
                  maxWidth: zoom === 1 ? '100%' : 'none',
                  height: zoom === 1 ? '100%' : 'auto',
                }}
              >
                {showGhostOriginal && tool === 'restore' && (
                  <img
                    src={session.originalPreviewUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-contain opacity-30 pointer-events-none select-none"
                  />
                )}
                <canvas
                  ref={editCanvasRef}
                  data-hide-custom-cursor={tool !== 'view' ? 'true' : undefined}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishStroke}
                  onPointerCancel={finishStroke}
                  className={`relative z-10 touch-none select-none ${
                    zoom === 1 ? 'max-h-full max-w-full w-auto h-auto' : 'w-full h-auto'
                  } ${tool !== 'view' ? 'cursor-none' : 'cursor-default'}`}
                />
              </div>
            ) : (
              <img
                src={previewImg}
                alt="Active portrait cutout preview"
                className="max-h-full w-auto object-contain object-bottom drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)]"
              />
            )}

            {/* Instant Brush Cursor Ring */}
            {session && tool !== 'view' && cursorInfo.visible && (
              <div
                className={`pointer-events-none rounded-full border-2 z-30 ${
                  tool === 'erase'
                    ? 'border-[var(--red)] bg-[var(--red)]/15'
                    : 'border-emerald-500 bg-emerald-500/15'
                }`}
                style={{
                  position: 'absolute',
                  left: cursorInfo.x,
                  top: cursorInfo.y,
                  width: cursorInfo.displayDiameter,
                  height: cursorInfo.displayDiameter,
                  transform: 'translate(-50%, -50%)',
                }}
              />
            )}
          </div>
        </div>

        {/* Right: Live Mini Intro Hero Preview */}
        <div className="lg:col-span-5 rounded-xl border border-[var(--hairline)] overflow-hidden bg-[var(--bg)] flex flex-col">
          <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--hairline)]">
            <span className="micro-label text-[var(--muted)]">Intro Hero Live Preview</span>
            <span className="font-mono-code text-[10px] text-[var(--red)]">Auto-cropped</span>
          </div>
          <div className="relative flex-1 min-h-[340px] overflow-hidden flex items-end justify-center paper-grain select-none">
            <div className="absolute inset-x-3 top-1/2 -translate-y-[58%] pointer-events-none z-10">
              <div className="font-display uppercase tracking-[-0.045em] leading-[0.82] text-[clamp(2rem,3.6vw,3rem)] text-[var(--red)] text-left">
                {profile.firstName}
              </div>
              <div className="font-display uppercase tracking-[-0.045em] leading-[0.82] text-[clamp(1.85rem,3.4vw,2.75rem)] text-[var(--ink)] text-right mt-1">
                {profile.lastName}
              </div>
            </div>
            <img
              src={previewImg}
              alt="Live hero placement preview"
              className="relative z-20 h-[84%] w-auto object-contain object-bottom drop-shadow-[0_18px_28px_rgba(0,0,0,0.24)] transition-transform duration-150"
              style={{
                transform: `translate3d(0, ${heroOffsetY}px, 0) scale(${heroScale})`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Upgraded Auto-Edge & Framing Sliders */}
      <div className="space-y-4 pt-2 border-t border-[var(--hairline)]">
        {session && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <SliderControl
                label="Edge Threshold"
                value={options.threshold}
                min={0.05}
                max={0.95}
                step={0.01}
                display={`${Math.round(options.threshold * 100)}%`}
                onChange={(v) => setOptions((o) => ({ ...o, threshold: v }))}
              />
              <SliderControl
                label="Edge Shift (Shrink / Grow)"
                value={options.edgeShift}
                min={-6}
                max={6}
                step={1}
                display={`${options.edgeShift > 0 ? '+' : ''}${options.edgeShift}px`}
                onChange={(v) => setOptions((o) => ({ ...o, edgeShift: Math.round(v) }))}
              />
              <SliderControl
                label="Edge Contrast"
                value={options.contrast}
                min={1}
                max={4}
                step={0.1}
                display={`${options.contrast.toFixed(1)}×`}
                onChange={(v) => setOptions((o) => ({ ...o, contrast: v }))}
              />
              <SliderControl
                label="Edge Feather"
                value={options.feather}
                min={0.01}
                max={0.3}
                step={0.01}
                display={`${Math.round(options.feather * 100)}%`}
                onChange={(v) => setOptions((o) => ({ ...o, feather: v }))}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5">
              <label className="flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.edgeSnap}
                  onChange={(e) => setOptions((o) => ({ ...o, edgeSnap: e.target.checked }))}
                  className="accent-[var(--red)]"
                />
                <span>RGB edge-snap refinement</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.cleanIslands}
                  onChange={(e) => setOptions((o) => ({ ...o, cleanIslands: e.target.checked }))}
                  className="accent-[var(--red)]"
                />
                <span>Remove floating speckles</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.softEdgeClean}
                  onChange={(e) => setOptions((o) => ({ ...o, softEdgeClean: e.target.checked }))}
                  className="accent-[var(--red)]"
                />
                <span>Decontaminate bright halos</span>
              </label>
            </div>
          </>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--hairline)]">
          {session && (
            <SliderControl
              label="Crop Padding"
              value={options.padding}
              min={0}
              max={0.24}
              step={0.01}
              display={`${Math.round(options.padding * 100)}%`}
              onChange={(v) => setOptions((o) => ({ ...o, padding: v }))}
            />
          )}
          <SliderControl
            label="Hero Portrait Scale"
            value={heroScale}
            min={0.8}
            max={1.35}
            step={0.01}
            display={`${heroScale.toFixed(2)}×`}
            onChange={setHeroScale}
          />
          <SliderControl
            label="Vertical Offset"
            value={heroOffsetY}
            min={-40}
            max={60}
            step={1}
            display={`${heroOffsetY >= 0 ? '+' : ''}${heroOffsetY}px`}
            onChange={(v) => setHeroOffsetY(Math.round(v))}
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--hairline)]">
        <div className="flex flex-wrap items-center gap-2">
          {session && (
            <>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--hairline)] micro-label hover:border-[var(--red)] transition-colors"
              >
                <Download size={12} /> Download Cutout PNG
              </button>
              <button
                type="button"
                onClick={() => {
                  setSession(null);
                  setCutoutUrl('');
                  setMeta(null);
                  manualOffsetRef.current = null;
                  undoStackRef.current = [];
                  setUndoCount(0);
                  setHasManualEdits(false);
                  setStatusMsg('');
                  setErrorMsg('');
                }}
                className="px-4 py-2 rounded-full micro-label text-[var(--muted)] hover:text-[var(--red)]"
              >
                Discard Draft
              </button>
            </>
          )}
          {!session && portraitOverride?.updatedAt && (
            <span className="font-mono-code text-[10px] text-[var(--muted)]">
              Active custom cutout · {new Date(portraitOverride.updatedAt).toLocaleString('en-IN')}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={saving || (!session && !hasFramingChanges) || (Boolean(session) && !cutoutUrl)}
          onClick={handleSave}
          className="px-6 py-2.5 rounded-full bg-[var(--red)] text-white micro-label font-semibold disabled:opacity-45 hover:bg-[var(--red-dark)] transition-colors"
        >
          {saving
            ? 'Publishing…'
            : session
              ? 'Save Cutout to Intro Hero'
              : 'Save Framing Adjustment'}
        </button>
      </div>
    </div>
  );
}

function SliderControl({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (next: number) => void;
}) {
  return (
    <label className="space-y-1.5 block">
      <div className="flex items-center justify-between gap-2">
        <span className="micro-label text-[var(--muted)]">{label}</span>
        <span className="font-mono-code text-[11px] font-semibold text-[var(--ink)]">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--red)] cursor-pointer"
      />
    </label>
  );
}
