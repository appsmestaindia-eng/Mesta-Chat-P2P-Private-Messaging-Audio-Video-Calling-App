import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CallStage } from '@/components/call/CallStage';
import { GroupDesktopStage } from '@/components/call/GroupDesktopStage';
import type { GridParticipant } from '@/components/call/GroupVideoGrid';
import type { StageVideoItem } from '@/components/call/StageVideoSurface';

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
    const { container } = render(<CallStage participants={twoParticipants} layout="desktop" />);
    const row = container.firstElementChild?.firstElementChild as HTMLElement;
    expect(row.style.paddingTop).not.toBe('');
    expect(row.style.paddingBottom).not.toBe('');
  });

  it('does not double-inset when the container already excludes the chrome', () => {
    const { container } = render(
      <CallStage participants={twoParticipants} layout="desktop" reserveChrome={false} />,
    );
    const row = container.firstElementChild?.firstElementChild as HTMLElement;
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
  const participants: GridParticipant[] = ['p1', 'p2', 'p3', 'p4'].map((id, index) => ({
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

  it('features the selected participant and keeps everyone else in the rail', () => {
    const { container } = render(
      <GroupDesktopStage participants={participants} featuredId="p2" />,
    );

    // Every participant keeps a tile, so nobody drops out of view.
    for (const participant of participants) {
      expect(screen.getByText(participant.name)).toBeTruthy();
    }

    // The featured tile sits in the flexible column; the rest sit in the rail.
    const rail = container.querySelector('.w-48');
    expect(rail).not.toBeNull();
    expect(rail?.children).toHaveLength(3);
  });

  it('falls back to the first participant when the featured id is gone', () => {
    const { container } = render(
      <GroupDesktopStage participants={participants} featuredId="departed" />,
    );

    const rail = container.querySelector('.w-48');
    expect(rail?.children).toHaveLength(3);
  });
});
