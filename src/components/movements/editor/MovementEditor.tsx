import { useBackCloses } from '@/hooks/useBackCloses';
import {
  Check,
  Eye,
  Image as ImageIcon,
  Loader2,
  Music2,
  Pencil,
  Redo2,
  RotateCw,
  Smile,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AudiencePicker, { type AudienceOption } from '@/components/movements/AudiencePicker';
import MovementUploadRing from '@/components/movements/MovementUploadRing';
import type { MovementAudience } from '@/services/movementSettings';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  type AudioTrack,
  composeFilter,
  cropRatio,
  defaultText,
  EMPTY_DOC,
  newId,
  normalizeDoc,
  type OverlayDoc,
  OverlayLayer,
  type StickerLayer,
  type Stroke,
  type TextLayer,
  useHistory,
} from './core';
import { AudioPanel, DrawPanel, FilterPanel, StickerPanel, TextPanel, type TextPreset } from './panels';

export interface MediaEditorOutput {
  file: File;
  caption: string;
  overlay: OverlayDoc;
  audioFile?: File;
}

type Tool = 'text' | 'audio' | 'emoji' | 'stickers' | 'draw' | 'filters' | 'crop' | 'rotate' | 'more';

const TOOLS: { id: Tool; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'text', label: 'Text', icon: Type },
  { id: 'audio', label: 'Audio', icon: Music2 },
  { id: 'emoji', label: 'Emoji', icon: Smile },
  { id: 'stickers', label: 'Stickers', icon: Sparkles },
  { id: 'draw', label: 'Draw', icon: Pencil },
  { id: 'filters', label: 'Filters', icon: ImageIcon },
  { id: 'crop', label: 'Crop', icon: ImageIcon },
  { id: 'rotate', label: 'Rotate', icon: RotateCw },
  { id: 'more', label: 'More', icon: Sparkles },
];

const PRESET_KEY = 'mesta.movement.textPresets';
const DRAFT_KEY = 'mesta.movement.draft';

function loadPresets(): TextPreset[] {
  try {
    const raw = localStorage.getItem(PRESET_KEY);
    const parsed = raw ? (JSON.parse(raw) as TextPreset[]) : [];
    return Array.isArray(parsed) ? parsed.filter((preset) => preset && preset.layer) : [];
  } catch {
    return [];
  }
}

export function MovementEditor({
  open,
  file,
  kind,
  onCancel,
  onCancelUpload,
  onShare,
  audience,
  audienceOptions,
  onAudienceChange,
  posting = false,
  uploadProgress = 0,
}: {
  open: boolean;
  file: File;
  kind: 'image' | 'video';
  previewUrl?: string;
  onCancel: () => void;
  onShare: (output: MediaEditorOutput) => void;
  audience: MovementAudience;
  audienceOptions: AudienceOption[];
  onAudienceChange: (next: MovementAudience) => void;
  posting?: boolean;
  uploadProgress?: number;
  onCancelUpload?: () => void;
}) {
  useBackCloses(open, onCancel);
  // The editor owns exactly one object URL per file and revokes it on change or
  // unmount. The caller's URL is never trusted, so a revoked or stale URL from
  // the camera modal can no longer produce a blank preview on reopen.
  const [activePreviewUrl, setActivePreviewUrl] = useState('');

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setActivePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const history = useHistory<OverlayDoc>(EMPTY_DOC);
  const doc = history.present ?? EMPTY_DOC;
  const [tool, setTool] = useState<Tool>('text');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [presets, setPresets] = useState<TextPreset[]>([]);
  const [showOriginal, setShowOriginal] = useState(false);
  const [drawColor, setDrawColor] = useState('#a855f7');
  const [drawWidth, setDrawWidth] = useState(4);
  const [erasing, setErasing] = useState(false);
  const [audioFile, setAudioFile] = useState<File | undefined>();
  const [draftRestored, setDraftRestored] = useState(false);
  const [liveStroke, setLiveStroke] = useState<Stroke | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const strokeRef = useRef<Stroke | null>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    if (open) setPresets(loadPresets());
  }, [open]);

  // Restore a draft for this exact file so an accidental exit loses nothing.
  useEffect(() => {
    if (!open) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as { key?: string; doc?: unknown; caption?: string };
      if (draft.key === `${file.name}:${file.size}`) {
        history.reset(normalizeDoc(draft.doc));
        setCaption(typeof draft.caption === 'string' ? draft.caption : '');
        setDraftRestored(true);
      }
    } catch {
      /* ignore a corrupt draft */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, file]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ key: `${file.name}:${file.size}`, doc, caption }),
        );
      } catch {
        /* storage full — drafts are best effort */
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [doc, caption, file, open]);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  const selectedText = useMemo(
    () => doc.texts.find((layer) => layer.id === selectedId) ?? null,
    [doc.texts, selectedId],
  );

  const commitWith = history.commitWith;

  const addText = () => {
    const layer = defaultText();
    commitWith((prev) => ({ ...prev, texts: [...prev.texts, layer] }));
    setSelectedId(layer.id);
    setTool('text');
  };

  const patchText = (patch: Partial<TextLayer>) => {
    if (!selectedText) return;
    const id = selectedText.id;
    commitWith((prev) => ({
      ...prev,
      texts: prev.texts.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)),
    }));
  };

  const addSticker = (emoji: string) => {
    const sticker: StickerLayer = {
      id: newId(),
      emoji,
      x: 0.5,
      y: 0.45,
      scale: 1,
      rotation: 0,
    };
    commitWith((prev) => ({ ...prev, stickers: [...prev.stickers, sticker] }));
    setSelectedId(sticker.id);
  };

  const moveLayer = useCallback(
    (id: string, x: number, y: number) => {
      commitWith((prev) => ({
        ...prev,
        texts: prev.texts.map((layer) => (layer.id === id ? { ...layer, x, y } : layer)),
        stickers: prev.stickers.map((layer) => (layer.id === id ? { ...layer, x, y } : layer)),
      }));
    },
    [commitWith],
  );

  const transformLayer = useCallback(
    (id: string, patch: { scale?: number; rotation?: number }) => {
      commitWith((prev) => ({
        ...prev,
        texts: prev.texts.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)),
        stickers: prev.stickers.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)),
      }));
    },
    [commitWith],
  );

  const deleteSelected = () => {
    if (!selectedId) return;
    const id = selectedId;
    commitWith((prev) => ({
      ...prev,
      texts: prev.texts.filter((layer) => layer.id !== id),
      stickers: prev.stickers.filter((layer) => layer.id !== id),
    }));
    setSelectedId(null);
  };

  const duplicateSelected = () => {
    if (!selectedText) return;
    const copy: TextLayer = {
      ...selectedText,
      id: newId(),
      x: Math.min(0.95, selectedText.x + 0.05),
      y: Math.min(0.95, selectedText.y + 0.05),
    };
    commitWith((prev) => ({ ...prev, texts: [...prev.texts, copy] }));
    setSelectedId(copy.id);
  };

  const savePreset = (name: string) => {
    if (!selectedText) return;
    const { id: _id, text: _text, x: _x, y: _y, ...style } = selectedText;
    const next = [...presets, { id: newId(), name, layer: style }];
    setPresets(next);
    localStorage.setItem(PRESET_KEY, JSON.stringify(next));
  };

  const applyPreset = (preset: TextPreset) => {
    if (!selectedText) return;
    patchText(preset.layer);
  };

  const deletePreset = (id: string) => {
    const next = presets.filter((preset) => preset.id !== id);
    setPresets(next);
    localStorage.setItem(PRESET_KEY, JSON.stringify(next));
  };

  /* ------------------------------------------------------------- drawing */

  const pointFromEvent = (event: React.PointerEvent): { x: number; y: number } | null => {
    const box = stageRef.current?.getBoundingClientRect();
    if (!box || !box.width || !box.height) return null;
    return {
      x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
    };
  };

  const startStroke = (event: React.PointerEvent) => {
    if (tool !== 'draw') {
      setSelectedId(null);
      return;
    }
    const point = pointFromEvent(event);
    if (!point) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    if (erasing) {
      const hit = doc.strokes.find((stroke) =>
        stroke.points.some((p) => Math.hypot(p.x - point.x, p.y - point.y) < 0.04),
      );
      if (hit) {
        const id = hit.id;
        commitWith((prev) => ({ ...prev, strokes: prev.strokes.filter((s) => s.id !== id) }));
      }
      return;
    }
    const stroke: Stroke = { id: newId(), color: drawColor, width: drawWidth, points: [point] };
    strokeRef.current = stroke;
    setLiveStroke({ ...stroke, points: [...stroke.points] });
  };

  const extendStroke = (event: React.PointerEvent) => {
    const stroke = strokeRef.current;
    if (!stroke) return;
    const point = pointFromEvent(event);
    if (!point) return;
    stroke.points.push(point);
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const current = strokeRef.current;
      if (current) setLiveStroke({ ...current, points: [...current.points] });
    });
  };

  const endStroke = () => {
    const stroke = strokeRef.current;
    strokeRef.current = null;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setLiveStroke(null);
    if (stroke && stroke.points.length > 1) {
      const finished: Stroke = { ...stroke, points: [...stroke.points] };
      commitWith((prev) => ({ ...prev, strokes: [...prev.strokes, finished] }));
    }
  };

  /* --------------------------------------------------------------- share */

  const share = () => {
    if (posting) return;
    localStorage.removeItem(DRAFT_KEY);
    onShare({ file, caption, overlay: doc, audioFile });
  };

  if (!open) return null;

  const filterCss = composeFilter(doc);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-10 w-10"
          onClick={onCancel}
          disabled={posting}
          aria-label="Close editor"
        >
          <X className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-10 w-10"
            disabled={posting || !history.canUndo}
            onClick={history.undo}
            aria-label="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-10 w-10"
            disabled={posting || !history.canRedo}
            onClick={history.redo}
            aria-label="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-10 w-10"
            disabled={posting}
            onClick={() => setShowOriginal((value) => !value)}
            aria-label={showOriginal ? 'Show edits' : 'Preview original'}
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-10 w-10"
            disabled={posting}
            onClick={() => {
              history.reset(EMPTY_DOC);
              setSelectedId(null);
            }}
            aria-label="Reset edits"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
        <Button type="button" className="h-10 gap-1.5 px-4" onClick={share} disabled={posting}>
          {posting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sharing…
            </>
          ) : (
            <>
              <Check className="h-4 w-4" />
              Share
            </>
          )}
        </Button>
      </header>

      {audienceOptions.length > 0 && (
        <div className="shrink-0 border-b border-border px-3 py-2">
          <AudiencePicker
            value={audience}
            options={audienceOptions}
            onChange={onAudienceChange}
            disabled={posting}
          />
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black p-2">
          <div
            ref={stageRef}
            className="relative max-h-full max-w-full touch-none overflow-hidden rounded-lg"
            style={{ aspectRatio: cropRatio(doc.crop) ?? (kind === 'video' ? '9 / 16' : undefined) }}
            onPointerDown={startStroke}
            onPointerMove={extendStroke}
            onPointerUp={endStroke}
            onPointerCancel={endStroke}
          >
            {kind === 'video' ? (
              <video
                ref={videoRef}
                src={activePreviewUrl}
                className={cn('h-full w-full', cropRatio(doc.crop) ? 'object-cover' : 'object-contain')}
                style={{ filter: showOriginal ? 'none' : filterCss, transform: `rotate(${doc.rotation}deg)` }}
                playsInline
                autoPlay
                loop
                muted={doc.originalVolume === 0}
                onError={() => console.warn('[MovementEditor] video preview failed to decode')}
                onLoadedMetadata={(event) => {
                  event.currentTarget.volume = doc.originalVolume;
                }}
              />
            ) : (
              <img
                src={activePreviewUrl}
                alt=""
                className={cn('h-full w-full', cropRatio(doc.crop) ? 'object-cover' : 'object-contain')}
                style={{ filter: showOriginal ? 'none' : filterCss, transform: `rotate(${doc.rotation}deg)` }}
                onError={() => console.warn('[MovementEditor] image preview failed to decode')}
              />
            )}

            {!showOriginal && (
              <OverlayLayer
                doc={doc}
                interactive={!posting && tool !== 'draw'}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onMove={moveLayer}
                onTransform={transformLayer}
                liveStroke={liveStroke}
              />
            )}

            {posting && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
                <MovementUploadRing
                  progress={uploadProgress}
                  onCancel={onCancelUpload}
                  className="text-white [&_p]:text-white/80 [&_span]:text-white"
                />
              </div>
            )}
          </div>
        </div>

        <aside className="flex max-h-[46dvh] shrink-0 flex-col border-t border-border md:max-h-none md:w-80 md:border-l md:border-t-0">
          <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-border px-2 py-2">
            {TOOLS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTool(item.id);
                    if (item.id === 'rotate') {
                      commitWith((prev) => ({ ...prev, rotation: (prev.rotation + 90) % 360 }));
                    }
                  }}
                  aria-pressed={tool === item.id}
                  className={cn(
                    'flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-md text-[10px]',
                    tool === item.id ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {draftRestored && (
              <p className="mb-2 rounded-md bg-muted px-2 py-1.5 text-[11px] text-muted-foreground">
                Draft restored from your last session.
              </p>
            )}

            {tool === 'text' && (
              <div className="space-y-2">
                <Button type="button" variant="outline" className="h-9 w-full gap-1.5" onClick={addText}>
                  <Type className="h-4 w-4" />
                  Add text
                </Button>
                {selectedText ? (
                  <TextPanel
                    layer={selectedText}
                    onChange={patchText}
                    onDuplicate={duplicateSelected}
                    onDelete={deleteSelected}
                    presets={presets}
                    onSavePreset={savePreset}
                    onApplyPreset={applyPreset}
                    onDeletePreset={deletePreset}
                  />
                ) : (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    Add a text layer, then drag it anywhere on the media.
                  </p>
                )}
              </div>
            )}

            {(tool === 'emoji' || tool === 'stickers') && <StickerPanel onPick={addSticker} />}

            {tool === 'audio' && (
              <AudioPanel
                audio={doc.audio}
                originalVolume={doc.originalVolume}
                hasOriginalAudio={kind === 'video'}
                onChange={(patch) => {
                  commitWith((prev) => {
                    const next: AudioTrack = {
                      name: prev.audio?.name ?? 'Audio',
                      volume: prev.audio?.volume ?? 0.8,
                      start: prev.audio?.start ?? 0,
                      duration: prev.audio?.duration ?? 30,
                      ...prev.audio,
                      ...patch,
                    };
                    return { ...prev, audio: next };
                  });
                }}
                onRemove={() => commitWith((prev) => ({ ...prev, audio: null }))}
                onOriginalVolume={(value) => {
                  commitWith((prev) => ({ ...prev, originalVolume: value }));
                  if (videoRef.current) videoRef.current.volume = value;
                }}
              />
            )}

            {tool === 'draw' && (
              <DrawPanel
                color={drawColor}
                width={drawWidth}
                erasing={erasing}
                onColor={setDrawColor}
                onWidth={setDrawWidth}
                onErasing={setErasing}
                onClear={() => commitWith((prev) => ({ ...prev, strokes: [] }))}
              />
            )}

            {(tool === 'filters' || tool === 'crop' || tool === 'rotate') && (
              <FilterPanel
                filter={doc.filter}
                crop={doc.crop}
                adjust={doc.adjust}
                rotation={doc.rotation}
                onFilter={(id) => commitWith((prev) => ({ ...prev, filter: id }))}
                onCrop={(id) => commitWith((prev) => ({ ...prev, crop: id }))}
                onAdjust={(patch) =>
                  commitWith((prev) => ({ ...prev, adjust: { ...prev.adjust, ...patch } }))
                }
                onRotate={() => commitWith((prev) => ({ ...prev, rotation: (prev.rotation + 90) % 360 }))}
              />
            )}

            {tool === 'more' && (
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 w-full"
                  onClick={() =>
                    commitWith((prev) => ({ ...prev, filter: 'none', rotation: 0, strokes: [] }))
                  }
                >
                  Reset filters and drawing
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 w-full"
                  onClick={() => {
                    history.reset(EMPTY_DOC);
                    setSelectedId(null);
                  }}
                >
                  Reset all edits
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 w-full"
                  onClick={() => setShowOriginal((value) => !value)}
                >
                  {showOriginal ? 'Show edits' : 'Preview original media'}
                </Button>
                <textarea
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  placeholder="Add a caption (optional)"
                  maxLength={280}
                  className="min-h-20 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
