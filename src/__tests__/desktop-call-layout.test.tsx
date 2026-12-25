import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CallStage } from '@/components/call/CallStage';
import { GroupDesktopStage } from '@/components/call/GroupDesktopStage';
import type { GridParticipant } from '@/components/call/GroupVideoGrid';
import type { StageVideoItem } from '@/components/call/StageVideoSurface';
import { resolveFeatured } from '@/lib/groupStage';

const twoParticipants: StageVideoItem[] = [
  { id: 'peer', name: 'Alice', avatarUrl: null, stream: null, cameraOff: false },
  { id: 'self', name: 'Me', avatarUrl: null, stream: null, cameraOff: false, isSelf: true },
];

function portraitStages(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('[style]')).filter(
    (el) => el.style.aspectRatio.replace(/\s/g, '') === '9/16',
  );
}

describe('desktop 1-to-1 call layout', () => {
  it('renders a 9:16 portrait stage plus a docked secondary panel', () => {
    const { container } = render(<CallStage participants={twoParticipants} layout="desktop" />);

    // Two portrait surfaces: the primary stage and the smaller docked panel.
    expect(portraitStages(container)).toHaveLength(2);

    // The secondary is a fixed panel that swaps on click, not a draggable preview.
    expect(screen.getByRole('button', { name: /on the main stage/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /floating preview/i })).toBeNull();
  });

  it('keeps the primary stage clear of the header and the control bar', () => {
    render(<CallStage participants={twoParticipants} layout="desktop" />);
    const row = screen.getByTestId('stage-row');
    expect(row.style.paddingTop).not.toBe('');
    expect(row.style.paddingBottom).not.toBe('');
  });

  it('does not double-inset when the container already excludes the chrome', () => {
    render(<CallStage participants={twoParticipants} layout="desktop" reserveChrome={false} />);
    const row = screen.getByTestId('stage-row');
    expect(row.style.paddingTop).toBe('0px');
    expect(row.style.paddingBottom).toBe('0px');
  });
});

describe('tablet and mobile call layout are unchanged', () => {
  it('tablet still uses the floating draggable preview', () => {
    const { container } = render(<CallStage participants={twoParticipants} layout="tablet" />);

    expect(portraitStages(container)).toHaveLength(0);
    expect(screen.getByRole('button', { name: /floating preview/i })).toBeTruthy();
  });

  it('mobile still uses the floating draggable preview', () => {
    const { container } = render(<CallStage participants={twoParticipants} layout="mobile" />);

    expect(portraitStages(container)).toHaveLength(0);
    expect(screen.getByRole('button', { name: /floating preview/i })).toBeTruthy();
  });
});

describe('desktop group call layout', () => {
  const base: GridParticipant[] = ['p1', 'p2', 'p3', 'p4'].map((id, index) => ({
    id,
    name: `Person ${index + 1}`,
    avatarUrl: null,
    stream: null,
    cameraOn: false,
    micOn: true,
    speaking: false,
    reconnecting: false,
    isSelf: index === 0,
  }));

  const withSpeaker = (id: string): GridParticipant[] =>
    base.map((p) => (p.id === id ? { ...p, speaking: true } : p));

  it('keeps every participant visible, with the rest in the rail', () => {
    const { container } = render(<GroupDesktopStage participants={base} pinnedId={null} />);

    for (const participant of base) {
      expect(screen.getByText(participant.name)).toBeTruthy();
    }

    const rail = container.querySelector('.w-48');
    expect(rail).not.toBeNull();
    expect(rail?.children).toHaveLength(3);
  });

  it('leads with a remote peer when nobody is speaking', () => {
    const { container } = render(<GroupDesktopStage participants={base} pinnedId={null} />);

    // Person 1 is self, so Person 2 takes the stage and the rail holds the rest.
    const rail = container.querySelector('.w-48');
    expect(rail?.textContent).toContain('Person 1');
    expect(rail?.textContent).not.toContain('Person 2');
  });

  it('promotes the active speaker to the stage', () => {
    const { container } = render(
      <GroupDesktopStage participants={withSpeaker('p3')} pinnedId={null} />,
    );

    const rail = container.querySelector('.w-48');
    expect(rail?.textContent).not.toContain('Person 3');
  });

  it('lets a manual pin outrank the speaker', () => {
    const { container } = render(
      <GroupDesktopStage participants={withSpeaker('p3')} pinnedId="p4" />,
    );

    const rail = container.querySelector('.w-48');
    expect(rail?.textContent).not.toContain('Person 4');
    expect(rail?.textContent).toContain('Person 3');
  });

  it('marks the stage as pinned so it does not look like it ignores the speaker', () => {
    render(<GroupDesktopStage participants={withSpeaker('p3')} pinnedId="p4" />);
    expect(screen.getByText('Pinned')).toBeTruthy();
  });

  it('shows no pin badge when nobody is pinned', () => {
    render(<GroupDesktopStage participants={base} pinnedId={null} />);
    expect(screen.queryByText('Pinned')).toBeNull();
  });
});

describe('resolveFeatured', () => {
  const c = (id: string, speaking = false, isSelf = false) => ({ id, speaking, isSelf });

  it('holds the stage while the featured participant keeps talking', () => {
    // 'b' is featured and still speaking, so 'c' must not steal the stage.
    expect(resolveFeatured([c('a'), c('b', true), c('c', true)], null, 'b')).toBe('b');
  });

  it('hands the stage over when the featured participant falls silent', () => {
    expect(resolveFeatured([c('a'), c('b'), c('c', true)], null, 'b')).toBe('c');
  });

  it('leaves the stage alone when nobody is speaking', () => {
    expect(resolveFeatured([c('a'), c('b'), c('c')], null, 'c')).toBe('c');
  });

  it('prefers a remote peer on the first render', () => {
    expect(resolveFeatured([c('self', false, true), c('peer')], null, null)).toBe('peer');
  });

  it('lets a pin override the speaker', () => {
    expect(resolveFeatured([c('a'), c('b', true)], 'a', 'b')).toBe('a');
  });

  it('ignores a pin for someone who left', () => {
    expect(resolveFeatured([c('a'), c('b', true)], 'gone', null)).toBe('b');
  });

  it('returns null for an empty room', () => {
    expect(resolveFeatured([], null, null)).toBeNull();
  });
});
