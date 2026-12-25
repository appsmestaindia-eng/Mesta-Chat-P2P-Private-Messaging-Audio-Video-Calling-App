import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CallOverlay } from '@/components/call/CallOverlay';

let smallWindow = false;
const stream = { getVideoTracks: () => [{}], getTracks: () => [{}] } as unknown as MediaStream;
const base = {
  phase: 'active', call: { id: 'c', conversation_id: 'v' }, callType: 'audio', localStream: null,
  peers: [{ userId: 'u2', stream, connection: null }], elapsed: 5, safetyCode: '',
};
let ctx: Record<string, unknown> = {};

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' }, profile: {} }) }));
vi.mock('@/contexts/CallContext', () => ({ useCall: () => ctx }));
vi.mock('@/hooks/useAndroidCallWindow', () => ({ useAndroidCallWindow: () => smallWindow }));
vi.mock('@/hooks/useCallScreenPresence', () => ({
  useIsOnCallScreen: () => true, shouldAutoFloat: () => false, callRoomPath: () => '/',
}));
vi.mock('@/services/api', () => ({ fetchMembers: vi.fn().mockResolvedValue([]) }));

const show = () => render(<MemoryRouter><CallOverlay /></MemoryRouter>);

describe('shared screens and the small window', () => {
  beforeEach(() => {
    smallWindow = false;
    ctx = { ...base };
    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
  });

  it('shows no video stage in a plain voice call', () => {
    expect(show().container.querySelector('video')).toBeNull();
  });

  it('shows a screen shared in a voice call', () => {
    ctx = { ...base, remoteSharing: true };
    expect(show().container.querySelector('video')).not.toBeNull();
  });

  it('shows a shared screen, uncropped, while the sender camera is off', () => {
    ctx = { ...base, callType: 'video', remoteCameraOff: true, cameraOff: true, remoteSharing: true };
    Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { configurable: true, get: () => 720 });
    Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { configurable: true, get: () => 1280 });
    const video = show().container.querySelector('video');
    expect(video?.className).toContain('opacity-100');
    expect(video?.className).toContain('object-contain');
  });

  it('shows only the call, without buttons, in the small window', () => {
    smallWindow = true;
    ctx = { ...base, callType: 'video' };
    show();
    expect(screen.getByTestId('pip-call')).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
