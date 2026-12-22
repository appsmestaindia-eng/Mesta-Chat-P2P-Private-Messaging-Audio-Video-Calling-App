import { Copy, Eraser, Pause, Play, RotateCw, Save, Trash2, Upload, Volume2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';
import {
  type Adjust,
  type AudioTrack,
  CROPS,
  EMOJI_GROUPS,
  FILTERS,
  FONT_STYLES,
  type TextAlign,
  type TextLayer,
} from './core';

const SWATCHES = ['#ffffff', '#000000', '#a855f7', '#ec4899', '#f97316', '#facc15', '#22c55e', '#38bdf8'];

function ToolRow({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-1.5">{children}</div>;
}

function Chip({
  active,
  onClick,
  children,
  label,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        'flex h-9 min-w-9 items-center justify-center rounded-md border px-2 text-xs font-medium transition-colors',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-background text-foreground hover:bg-muted',
      )}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ text */

export interface TextPreset {
  id: string;
  name: string;
  layer: Omit<TextLayer, 'id' | 'text' | 'x' | 'y'>;
}

export function TextPanel({
  layer,
  onChange,
  onDuplicate,
  onDelete,
  presets,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
}: {
  layer: TextLayer;
  onChange: (patch: Partial<TextLayer>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  presets: TextPreset[];
  onSavePreset: (name: string) => void;
  onApplyPreset: (preset: TextPreset) => void;
  onDeletePreset: (id: string) => void;
}) {
  const [presetName, setPresetName] = useState('');

  return (
    <div className="space-y-3">
      <Input
        value={layer.text}
        onChange={(event) => onChange({ text: event.target.value })}
        placeholder="Type your text"
        maxLength={180}
        className="h-10"
        aria-label="Text content"
      />

      <div>
        <Label className="text-xs text-muted-foreground">Font style</Label>
        <div className="mt-1 grid grid-cols-3 gap-1.5">
          {FONT_STYLES.map((font) => (
            <button
              key={font.id}
              type="button"
              onClick={() => onChange({ fontFamily: font.stack })}
              style={{ fontFamily: font.stack }}
              className={cn(
                'h-9 truncate rounded-md border px-1 text-xs',
                layer.fontFamily === font.stack
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border hover:bg-muted',
              )}
            >
              {font.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label className="text-xs text-muted-foreground">Size · {Math.round(layer.fontSize)}</Label>
        <Slider
          value={[layer.fontSize]}
          min={18}
          max={140}
          step={1}
          onValueChange={([value]) => onChange({ fontSize: value })}
          className="mt-1"
        />
      </div>

      <div>
        <Label className="text-xs text-muted-foreground">Colour</Label>
        <ToolRow>
          {SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => onChange({ color })}
              aria-label={`Text colour ${color}`}
              className={cn(
                'h-7 w-7 rounded-full border-2',
                layer.color === color ? 'border-primary' : 'border-border',
              )}
              style={{ background: color }}
            />
          ))}
          <input
            type="color"
            value={layer.color}
            onChange={(event) => onChange({ color: event.target.value })}
            aria-label="Custom text colour"
            className="h-7 w-7 cursor-pointer rounded-full border border-border bg-transparent"
          />
        </ToolRow>
      </div>

      <ToolRow>
        {(['left', 'center', 'right'] as TextAlign[]).map((align) => (
          <Chip
            key={align}
            label={`Align ${align}`}
            active={layer.align === align}
            onClick={() => onChange({ align })}
          >
            {align === 'left' ? '⬅' : align === 'center' ? '↔' : '➡'}
          </Chip>
        ))}
        <Chip label="Bold" active={layer.bold} onClick={() => onChange({ bold: !layer.bold })}>
          <span className="font-bold">B</span>
        </Chip>
        <Chip label="Italic" active={layer.italic} onClick={() => onChange({ italic: !layer.italic })}>
          <span className="italic">I</span>
        </Chip>
        <Chip
          label="Underline"
          active={layer.underline}
          onClick={() => onChange({ underline: !layer.underline })}
        >
          <span className="underline">U</span>
        </Chip>
        <Chip label="Shadow" active={layer.shadow} onClick={() => onChange({ shadow: !layer.shadow })}>
          S
        </Chip>
        <Chip label="Outline" active={layer.outline} onClick={() => onChange({ outline: !layer.outline })}>
          O
        </Chip>
      </ToolRow>

      <div>
        <Label className="text-xs text-muted-foreground">Background</Label>
        <ToolRow>
          <Chip
            label="No background"
            active={layer.background === null}
            onClick={() => onChange({ background: null })}
          >
            None
          </Chip>
          {['#000000', '#ffffff', '#a855f7', '#ec4899'].map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => onChange({ background: color })}
              aria-label={`Background ${color}`}
              className={cn(
                'h-7 w-7 rounded-md border-2',
                layer.background === color ? 'border-primary' : 'border-border',
              )}
              style={{ background: color }}
            />
          ))}
        </ToolRow>
      </div>

      <div>
        <Label className="text-xs text-muted-foreground">Rotation · {Math.round(layer.rotation)}°</Label>
        <Slider
          value={[layer.rotation]}
          min={-180}
          max={180}
          step={1}
          onValueChange={([value]) => onChange({ rotation: value })}
          className="mt-1"
        />
      </div>

      <ToolRow>
        <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" onClick={onDuplicate}>
          <Copy className="h-3.5 w-3.5" />
          Duplicate
        </Button>
        <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </Button>
      </ToolRow>

      <div className="space-y-1.5 border-t border-border pt-2">
        <Label className="text-xs text-muted-foreground">Saved styles</Label>
        <div className="flex gap-1.5">
          <Input
            value={presetName}
            onChange={(event) => setPresetName(event.target.value)}
            placeholder="Style name"
            maxLength={24}
            className="h-9"
            aria-label="Style name"
          />
          <Button
            type="button"
            size="sm"
            className="h-9 shrink-0 gap-1.5"
            disabled={!presetName.trim()}
            onClick={() => {
              onSavePreset(presetName.trim());
              setPresetName('');
            }}
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>
        </div>
        {presets.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <span key={preset.id} className="flex items-center gap-1 rounded-md border border-border">
                <button
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="h-8 px-2 text-xs hover:bg-muted"
                  style={{ fontFamily: preset.layer.fontFamily }}
                >
                  {preset.name}
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePreset(preset.id)}
                  aria-label={`Delete ${preset.name}`}
                  className="h-8 px-1.5 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- stickers */

export function StickerPanel({ onPick }: { onPick: (emoji: string) => void }) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return EMOJI_GROUPS;
    return EMOJI_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (emoji) => group.label.toLowerCase().includes(term) || emoji.includes(term),
      ),
    })).filter((group) => group.items.length > 0);
  }, [query]);

  return (
    <div className="space-y-2">
      <Input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search emoji or stickers"
        className="h-9"
        aria-label="Search emoji or stickers"
      />
      <div className="max-h-56 space-y-2 overflow-y-auto">
        {groups.length === 0 && (
          <p className="py-6 text-center text-xs text-muted-foreground">Nothing matches that search.</p>
        )}
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1 text-[11px] uppercase tracking-wide text-muted-foreground">{group.label}</p>
            <div className="grid grid-cols-8 gap-1">
              {group.items.map((emoji) => (
                <button
                  key={`${group.label}-${emoji}`}
                  type="button"
                  onClick={() => onPick(emoji)}
                  aria-label={`Add ${emoji}`}
                  className="flex h-9 items-center justify-center rounded-md text-xl hover:bg-muted"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ audio */

export function AudioPanel({
  audio,
  originalVolume,
  hasOriginalAudio,
  onChange,
  onRemove,
  onOriginalVolume,
}: {
  audio: AudioTrack | null;
  originalVolume: number;
  hasOriginalAudio: boolean;
  onChange: (patch: Partial<AudioTrack>) => void;
  onRemove: () => void;
  onOriginalVolume: (value: number) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('audio/')) return;
    onChange({
      name: file.name,
      url: URL.createObjectURL(file),
      volume: 0.8,
      start: 0,
      duration: 30,
    });
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(event) => pick(event.target.files?.[0])}
      />
      <Button
        type="button"
        variant="outline"
        className="h-10 w-full gap-1.5"
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="h-4 w-4" />
        {audio ? 'Replace audio' : 'Add audio from device'}
      </Button>

      {audio && (
        <div className="space-y-2 rounded-md border border-border p-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0"
              aria-label={playing ? 'Pause preview' : 'Play preview'}
              onClick={() => {
                const element = audioRef.current;
                if (!element) return;
                if (playing) {
                  element.pause();
                  setPlaying(false);
                } else {
                  element.currentTime = audio.start;
                  void element.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
                }
              }}
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <span className="min-w-0 flex-1 truncate text-xs">{audio.name}</span>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0 text-destructive"
              aria-label="Remove audio"
              onClick={() => {
                audioRef.current?.pause();
                setPlaying(false);
                onRemove();
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
          {audio.url && (
            <audio
              ref={audioRef}
              src={audio.url}
              onEnded={() => setPlaying(false)}
              onTimeUpdate={(event) => {
                const element = event.currentTarget;
                if (element.currentTime >= audio.start + audio.duration) {
                  element.pause();
                  setPlaying(false);
                }
              }}
            />
          )}
          <div>
            <Label className="text-xs text-muted-foreground">Music volume · {Math.round(audio.volume * 100)}%</Label>
            <Slider
              value={[audio.volume * 100]}
              min={0}
              max={100}
              step={1}
              onValueChange={([value]) => onChange({ volume: value / 100 })}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Start at · {audio.start.toFixed(1)}s</Label>
            <Slider
              value={[audio.start]}
              min={0}
              max={120}
              step={0.5}
              onValueChange={([value]) => onChange({ start: value })}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Play for · {audio.duration.toFixed(0)}s</Label>
            <Slider
              value={[audio.duration]}
              min={3}
              max={60}
              step={1}
              onValueChange={([value]) => onChange({ duration: value })}
            />
          </div>
        </div>
      )}

      {hasOriginalAudio && (
        <div>
          <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Volume2 className="h-3.5 w-3.5" />
            Original video sound · {Math.round(originalVolume * 100)}%
          </Label>
          <Slider
            value={[originalVolume * 100]}
            min={0}
            max={100}
            step={1}
            onValueChange={([value]) => onOriginalVolume(value / 100)}
          />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------- draw */

export function DrawPanel({
  color,
  width,
  erasing,
  onColor,
  onWidth,
  onErasing,
  onClear,
}: {
  color: string;
  width: number;
  erasing: boolean;
  onColor: (value: string) => void;
  onWidth: (value: number) => void;
  onErasing: (value: boolean) => void;
  onClear: () => void;
}) {
  return (
    <div className="space-y-3">
      <ToolRow>
        <Chip label="Pen" active={!erasing} onClick={() => onErasing(false)}>
          Pen
        </Chip>
        <Chip label="Eraser" active={erasing} onClick={() => onErasing(true)}>
          <Eraser className="h-4 w-4" />
        </Chip>
        <Button type="button" variant="outline" size="sm" className="h-9" onClick={onClear}>
          Clear drawing
        </Button>
      </ToolRow>
      <div>
        <Label className="text-xs text-muted-foreground">Colour</Label>
        <ToolRow>
          {SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => onColor(swatch)}
              aria-label={`Pen colour ${swatch}`}
              className={cn(
                'h-7 w-7 rounded-full border-2',
                color === swatch ? 'border-primary' : 'border-border',
              )}
              style={{ background: swatch }}
            />
          ))}
          <input
            type="color"
            value={color}
            onChange={(event) => onColor(event.target.value)}
            aria-label="Custom pen colour"
            className="h-7 w-7 cursor-pointer rounded-full border border-border bg-transparent"
          />
        </ToolRow>
      </div>
      <div>
        <Label className="text-xs text-muted-foreground">Brush size · {width}</Label>
        <Slider
          value={[width]}
          min={1}
          max={24}
          step={1}
          onValueChange={([value]) => onWidth(value)}
        />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- filter */

export function FilterPanel({
  filter,
  crop,
  adjust,
  rotation,
  onFilter,
  onCrop,
  onAdjust,
  onRotate,
}: {
  filter: string;
  crop: string;
  adjust: Adjust;
  rotation: number;
  onFilter: (id: string) => void;
  onCrop: (id: string) => void;
  onAdjust: (patch: Partial<Adjust>) => void;
  onRotate: () => void;
}) {
  return (
    <div className="space-y-3">
      <div>
        <Label className="text-xs text-muted-foreground">Filter</Label>
        <div className="mt-1 grid grid-cols-4 gap-1.5">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onFilter(item.id)}
              className={cn(
                'h-9 rounded-md border text-xs',
                filter === item.id
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border hover:bg-muted',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label className="text-xs text-muted-foreground">Crop</Label>
        <div className="mt-1 grid grid-cols-5 gap-1.5">
          {CROPS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onCrop(item.id)}
              className={cn(
                'h-9 rounded-md border text-[11px]',
                crop === item.id
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border hover:bg-muted',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Adjust</Label>
        <div>
          <p className="text-[11px] text-muted-foreground">Brightness · {Math.round(adjust.brightness * 100)}%</p>
          <Slider
            value={[adjust.brightness * 100]}
            min={50}
            max={160}
            step={1}
            onValueChange={([value]) => onAdjust({ brightness: value / 100 })}
          />
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Contrast · {Math.round(adjust.contrast * 100)}%</p>
          <Slider
            value={[adjust.contrast * 100]}
            min={50}
            max={160}
            step={1}
            onValueChange={([value]) => onAdjust({ contrast: value / 100 })}
          />
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Saturation · {Math.round(adjust.saturation * 100)}%</p>
          <Slider
            value={[adjust.saturation * 100]}
            min={0}
            max={200}
            step={1}
            onValueChange={([value]) => onAdjust({ saturation: value / 100 })}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-9 w-full"
          onClick={() => onAdjust({ brightness: 1, contrast: 1, saturation: 1 })}
        >
          Reset adjust
        </Button>
      </div>

      <Button type="button" variant="outline" className="h-10 w-full gap-1.5" onClick={onRotate}>
        <RotateCw className="h-4 w-4" />
        Rotate 90° · {rotation}°
      </Button>
    </div>
  );
}
