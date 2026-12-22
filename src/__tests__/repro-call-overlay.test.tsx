import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CallOverlay } from '@/components/call/CallOverlay';

// Mock contexts and hooks
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1' },
    profile: { id: 'user-1', display_name: 'Test User', username: 'testuser' },
  }),
}));

const mockCallContext = {
  phase: 'active',
  call: { id: 'call-1', conversation_id: 'conv-1', call_type: 'video' },
  callType: 'video',
  localStream: null,
  peers: [],
  muted: false,
  cameraOff: false,
  remoteCameraOff: false,
  error: null as string | null,
  cameraStarting: false,
  cameraError: null as string | null,
  clearCameraError: vi.fn(),
  elapsed: 45,
  acceptCall: vi.fn(),
  declineCall: vi.fn(),
  endCall: vi.fn(),
  toggleMute: vi.fn(),
  toggleCamera: vi.fn(),
  switchCamera: vi.fn(),
  toggleVideoMode: vi.fn(),
  sharing: false,
  toggleScreenShare: vi.fn(),
  videoRequested: false,
  acceptVideoRequest: vi.fn(),
  dismissVideoRequest: vi.fn(),
  safetyCode: '1234',
};

vi.mock('@/contexts/CallContext', () => ({
  useCall: () => mockCallContext,
}));

vi.mock('@/hooks/useCallScreenPresence', () => ({
  useIsOnCallScreen: () => true,
  shouldAutoFloat: () => false,
  callRoomPath: (id: string) => `/chat/${id}`,
}));

vi.mock('@/services/api', () => ({
  fetchMembers: vi.fn().mockResolvedValue([]),
}));

describe('CallOverlay stacking, visibility and controls', () => {
  it('renders call controls permanently in foreground stacking context without hiding', () => {
    const { container } = render(
      <MemoryRouter>
        <CallOverlay />
      </MemoryRouter>
    );

    // Controls must be present and accessible
    const muteBtn = screen.getByLabelText('Mute');
    const cameraBtn = screen.getByLabelText('Turn camera off');
    const switchCameraBtn = screen.getByLabelText('Switch camera');
    const minimizeBtn = screen.getByLabelText('Minimize call');
    const endCallBtn = screen.getByLabelText('End call');

    expect(muteBtn).toBeInTheDocument();
    expect(cameraBtn).toBeInTheDocument();
    expect(switchCameraBtn).toBeInTheDocument();
    expect(minimizeBtn).toBeInTheDocument();
    expect(endCallBtn).toBeInTheDocument();

    // The stage container must have z-0
    const stageWrapper = container.querySelector('.absolute.inset-0.z-0');
    expect(stageWrapper).toBeInTheDocument();

    // The controls/header chrome container must have z-40 and pointer-events-none
    const chromeWrapper = container.querySelector('.absolute.inset-0.z-40');
    expect(chromeWrapper).toBeInTheDocument();
    expect(chromeWrapper?.className).toContain('pointer-events-none');

    // The header and controls within chromeWrapper must have pointer-events-auto
    const controlsContainer = muteBtn.closest('.pointer-events-auto');
    expect(controlsContainer).toBeInTheDocument();
    expect(controlsContainer?.className).toContain('pb-[max(1.5rem,env(safe-area-inset-bottom))]');
  });

  it('renders turn on camera banner with pointer-events-auto above controls when videoRequested is true', () => {
    mockCallContext.videoRequested = true;

    render(
      <MemoryRouter>
        <CallOverlay />
      </MemoryRouter>
    );

    const bannerText = screen.getByText(/turned on their camera\. Turn yours on to see each other\./i);
    expect(bannerText).toBeInTheDocument();

    const notNowBtn = screen.getByText('Not now');
    const turnOnBtn = screen.getByText('Turn on camera');
    expect(notNowBtn).toBeInTheDocument();
    expect(turnOnBtn).toBeInTheDocument();

    const bannerContainer = bannerText.closest('.pointer-events-auto');
    expect(bannerContainer).toBeInTheDocument();

    turnOnBtn.click();
    expect(mockCallContext.acceptVideoRequest).toHaveBeenCalledTimes(1);

    mockCallContext.videoRequested = false;
  });

  it('renders camera error banner when cameraError is set and allows dismissal', () => {
    mockCallContext.cameraError = 'Camera permission was denied.';

    render(
      <MemoryRouter>
        <CallOverlay />
      </MemoryRouter>
    );

    expect(screen.getByText('Camera permission was denied.')).toBeInTheDocument();
    const dismissBtn = screen.getByText('Dismiss');
    expect(dismissBtn).toBeInTheDocument();

    dismissBtn.click();
    expect(mockCallContext.clearCameraError).toHaveBeenCalledTimes(1);

    mockCallContext.cameraError = null;
  });
});
