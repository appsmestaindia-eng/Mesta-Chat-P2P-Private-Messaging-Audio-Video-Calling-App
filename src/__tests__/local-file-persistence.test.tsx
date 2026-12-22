import './idb-setup';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import {
  deleteLocalFile,
  getLocalFile,
  hasLocalFile,
  saveLocalFile,
  subscribeLocalFiles,
} from '@/lib/localFiles';
import { LocalFileMessage } from '@/components/chat/LocalFileMessage';
import {
  cancelTransfer,
  dismissTransfer,
  registerTransfer,
  updateTransfer,
} from '@/lib/transferStore';
import type { ActiveTransfer } from '@/lib/transferStore';

const record = (messageId: string) => ({
  messageId,
  conversationId: 'conv-1',
  senderId: 'user-2',
  name: 'clip.mp4',
  mime: 'video/mp4',
  size: 5,
  sha256: 'abc',
  receivedAt: Date.now(),
  blob: new Blob(['hello'], { type: 'video/mp4' }),
});

let urlCounter = 0;
function transfer(overrides: Partial<ActiveTransfer> = {}): ActiveTransfer {
  return {
    id: 't1',
    messageId: 'msg-1',
    conversationId: 'conv-1',
    role: 'receiver',
    fileName: 'clip.mp4',
    fileSize: 5,
    mime: 'video/mp4',
    phase: 'transferring',
    bytes: 0,
    total: 5,
    speed: 0,
    relay: false,
    minimized: false,
    startedAt: 1,
    engine: null,
    ...overrides,
  };
}

beforeEach(async () => {
  cancelTransfer('t1');
  dismissTransfer('t1');
  urlCounter = 0;
  vi.stubGlobal('URL', {
    createObjectURL: () => `blob:test/${(urlCounter += 1)}`,
    revokeObjectURL: () => undefined,
  });
  await deleteLocalFile('msg-1').catch(() => undefined);
  await deleteLocalFile('msg-2').catch(() => undefined);
});

describe('local file store', () => {
  it('round-trips a blob and its metadata', async () => {
    await saveLocalFile(record('msg-1'));
    const stored = await getLocalFile('msg-1');
    expect(stored?.name).toBe('clip.mp4');
    expect(stored?.mime).toBe('video/mp4');
    expect(stored?.sha256).toBe('abc');
    expect(await stored!.blob.text()).toBe('hello');
  });

  it('reports presence without loading the blob', async () => {
    expect(await hasLocalFile('msg-1')).toBe(false);
    await saveLocalFile(record('msg-1'));
    expect(await hasLocalFile('msg-1')).toBe(true);
  });

  it('notifies subscribers on save and delete', async () => {
    const seen: string[] = [];
    const unsubscribe = subscribeLocalFiles((id) => seen.push(id));
    await saveLocalFile(record('msg-1'));
    await deleteLocalFile('msg-1');
    unsubscribe();
    expect(seen).toEqual(['msg-1', 'msg-1']);
  });

  it('stops notifying after unsubscribe', async () => {
    const seen: string[] = [];
    const unsubscribe = subscribeLocalFiles((id) => seen.push(id));
    unsubscribe();
    await saveLocalFile(record('msg-2'));
    expect(seen).toEqual([]);
  });
});

describe('LocalFileMessage', () => {
  it('shows the unavailable message when nothing is stored', async () => {
    render(<LocalFileMessage messageId="msg-1" name="clip.mp4" mime="video/mp4" size={5} isOwn={false} />);
    await waitFor(() => expect(screen.getByText('Not stored on this device')).toBeTruthy());
  });

  it('replaces the unavailable message once the file lands', async () => {
    // This is the regression: the message renders before the write completes.
    render(<LocalFileMessage messageId="msg-1" name="clip.mp4" mime="video/mp4" size={5} isOwn={false} />);
    await waitFor(() => expect(screen.getByText('Not stored on this device')).toBeTruthy());

    await saveLocalFile(record('msg-1'));

    await waitFor(() => expect(screen.getByText('Download')).toBeTruthy());
    expect(screen.queryByText('Not stored on this device')).toBeNull();
    expect(screen.getByText('Stored on this device only')).toBeTruthy();
  });

  it('renders a video element for a stored video', async () => {
    await saveLocalFile(record('msg-1'));
    const { container } = render(
      <LocalFileMessage messageId="msg-1" name="clip.mp4" mime="video/mp4" size={5} isOwn={false} />,
    );
    await waitFor(() => expect(container.querySelector('video')).toBeTruthy());
  });

  it('renders an audio element for a stored audio file', async () => {
    await saveLocalFile({ ...record('msg-2'), name: 'note.m4a', mime: 'audio/mp4' });
    const { container } = render(
      <LocalFileMessage messageId="msg-2" name="note.m4a" mime="audio/mp4" size={5} isOwn={false} />,
    );
    await waitFor(() => expect(container.querySelector('audio')).toBeTruthy());
  });

  it('renders a document card for an unknown type', async () => {
    await saveLocalFile({ ...record('msg-2'), name: 'report.pdf', mime: 'application/pdf' });
    const { container } = render(
      <LocalFileMessage messageId="msg-2" name="report.pdf" mime="application/pdf" size={5} isOwn={false} />,
    );
    await waitFor(() => expect(container.querySelector('iframe')).toBeTruthy());
  });

  it('tells the sender the file came from this device', async () => {
    render(<LocalFileMessage messageId="msg-1" name="clip.mp4" mime="video/mp4" size={5} isOwn />);
    await waitFor(() => expect(screen.getByText(/Sent from this device/)).toBeTruthy());
  });
});

describe('processing card', () => {
  it('shows progress while the transfer runs, then the preview', async () => {
    registerTransfer(transfer({ bytes: 2, total: 5 }));
    render(<LocalFileMessage messageId="msg-1" name="clip.mp4" mime="video/mp4" size={5} isOwn={false} />);

    await waitFor(() =>
      expect(screen.getByText(/processing your file/)).toBeTruthy(),
    );
    expect(screen.getByText('40%')).toBeTruthy();
    expect(screen.queryByText('Not stored on this device')).toBeNull();

    updateTransfer('t1', { phase: 'completed' });
    await saveLocalFile(record('msg-1'));

    await waitFor(() => expect(screen.getByText('Download')).toBeTruthy());
    expect(screen.queryByText(/processing your file/)).toBeNull();
  });

  it('never shows a preview while the transfer is still running', async () => {
    registerTransfer(transfer({ phase: 'verifying', bytes: 5, total: 5 }));
    const { container } = render(
      <LocalFileMessage messageId="msg-1" name="clip.mp4" mime="video/mp4" size={5} isOwn={false} />,
    );
    await waitFor(() => expect(screen.getByText(/processing your file/)).toBeTruthy());
    expect(container.querySelector('video')).toBeNull();
    expect(screen.queryByText('Download')).toBeNull();
  });
});
