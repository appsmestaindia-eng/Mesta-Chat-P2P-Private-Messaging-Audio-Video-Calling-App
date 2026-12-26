import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EncryptedMedia } from '@/components/chat/EncryptedMedia';
import { downloadEncryptedMedia } from '@/services/storage';

vi.mock('@/services/storage', () => ({ downloadEncryptedMedia: vi.fn() }));
vi.mock('@/lib/nativeBridge', () => ({ saveLocalBlob: vi.fn() }));

const downloadMock = vi.mocked(downloadEncryptedMedia);

const props = {
  conversationId: 'conv-1',
  path: 'media/photo.enc',
  iv: 'aXYtMTIzNDU2Nzg5',
  mime: 'image/jpeg',
  name: 'holiday.jpg',
  size: 2048,
};

beforeEach(() => {
  downloadMock.mockReset();
  downloadMock.mockResolvedValue(new Blob(['plain'], { type: 'image/jpeg' }));
  vi.stubGlobal('URL', {
    createObjectURL: () => 'blob:decrypted/1',
    revokeObjectURL: () => undefined,
  });
});

describe('EncryptedMedia image viewer', () => {
  it('opens the viewer automatically once the photo is decrypted', async () => {
    render(<EncryptedMedia {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /Tap to load photo/ }));
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'holiday.jpg' })).toBeTruthy());
    expect(downloadMock).toHaveBeenCalledWith('conv-1', 'media/photo.enc', props.iv, undefined, expect.any(Function));
  });

  it('opens the viewer when the thumbnail is tapped', async () => {
    render(<EncryptedMedia {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /Tap to load photo/ }));
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'holiday.jpg' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: /Open holiday.jpg full screen/ }));
    expect(screen.getByRole('dialog', { name: 'holiday.jpg' })).toBeTruthy();
  });

  it('shows a retry instead of the viewer when decryption fails', async () => {
    downloadMock.mockRejectedValue(new Error('KEY_UNAVAILABLE'));
    render(<EncryptedMedia {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /Tap to load photo/ }));
    await waitFor(() =>
      expect(screen.getByText(/Waiting for the encryption key/)).toBeTruthy(),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('does not auto-open the viewer for non-image media', async () => {
    render(<EncryptedMedia {...props} mime="application/pdf" name="report.pdf" />);
    fireEvent.click(screen.getByRole('button', { name: /report.pdf/ }));
    await waitFor(() => expect(downloadMock).toHaveBeenCalledOnce());
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
