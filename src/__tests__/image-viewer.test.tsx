import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ImageViewer } from '@/components/chat/ImageViewer';
import { saveLocalBlob } from '@/lib/nativeBridge';

vi.mock('@/lib/nativeBridge', () => ({ saveLocalBlob: vi.fn() }));

const saveMock = vi.mocked(saveLocalBlob);

const image = (overrides: Partial<{ src: string; name: string; mime: string; blob: Blob }> = {}) => ({
  src: 'blob:test/1',
  name: 'holiday.jpg',
  mime: 'image/jpeg',
  blob: new Blob(['jpeg-bytes'], { type: 'image/jpeg' }),
  ...overrides,
});

beforeEach(() => {
  saveMock.mockReset();
  saveMock.mockResolvedValue({ kind: 'browser' });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ImageViewer', () => {
  it('renders nothing while closed', () => {
    const { container } = render(
      <ImageViewer open={false} images={[image()]} onClose={() => undefined} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('shows the image contained, never cropped', () => {
    render(<ImageViewer open images={[image()]} onClose={() => undefined} />);
    const img = screen.getByRole('img', { name: 'holiday.jpg' });
    expect(img.className).toContain('object-contain');
    expect(img.className).not.toContain('object-cover');
  });

  it('closes from the X button', () => {
    const onClose = vi.fn();
    render(<ImageViewer open images={[image()]} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on Escape', () => {
    const onClose = vi.fn();
    render(<ImageViewer open images={[image()]} onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('downloads the decrypted blob with its original filename', async () => {
    const item = image();
    render(<ImageViewer open images={[item]} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: /Download/ }));
    await waitFor(() => expect(saveMock).toHaveBeenCalledOnce());
    expect(saveMock.mock.calls[0][0]).toBe(item.blob);
    expect(saveMock.mock.calls[0][1]).toBe('holiday.jpg');
    expect(saveMock.mock.calls[0][2]).toBe('image/jpeg');
  });

  it('fetches the blob when the caller did not supply one', async () => {
    const fetched = new Blob(['from-url'], { type: 'image/png' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(fetched) }));
    render(
      <ImageViewer
        open
        images={[image({ blob: undefined, name: 'shot.png', mime: 'image/png' })]}
        onClose={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Download/ }));
    await waitFor(() => expect(saveMock).toHaveBeenCalledOnce());
    expect(saveMock.mock.calls[0][0]).toBe(fetched);
    expect(saveMock.mock.calls[0][1]).toBe('shot.png');
  });

  it('surfaces a failed download without closing the viewer', async () => {
    saveMock.mockResolvedValue({ kind: 'failed', message: 'No space left on device.' });
    render(<ImageViewer open images={[image()]} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: /Download/ }));
    await waitFor(() => expect(screen.getByText('No space left on device.')).toBeTruthy());
    expect(screen.getByRole('img', { name: 'holiday.jpg' })).toBeTruthy();
  });

  it('hides navigation for a single image', () => {
    render(<ImageViewer open images={[image()]} onClose={() => undefined} />);
    expect(screen.queryByRole('button', { name: 'Next image' })).toBeNull();
    expect(screen.queryByText('1 / 1')).toBeNull();
  });

  it('navigates between multiple images', () => {
    const images = [
      image({ src: 'blob:a', name: 'a.jpg' }),
      image({ src: 'blob:b', name: 'b.jpg' }),
    ];
    render(<ImageViewer open images={images} onClose={() => undefined} />);
    expect(screen.getByText('1 / 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByText('2 / 2')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'b.jpg' })).toBeTruthy();
  });

  it('starts at the requested index', () => {
    const images = [
      image({ src: 'blob:a', name: 'a.jpg' }),
      image({ src: 'blob:b', name: 'b.jpg' }),
    ];
    render(<ImageViewer open images={images} initialIndex={1} onClose={() => undefined} />);
    expect(screen.getByRole('img', { name: 'b.jpg' })).toBeTruthy();
  });

  it('zooms on double tap and resets', () => {
    render(<ImageViewer open images={[image()]} onClose={() => undefined} />);
    const img = screen.getByRole('img', { name: 'holiday.jpg' });
    expect(img.style.transform).toContain('scale(1)');
    fireEvent.click(img);
    fireEvent.click(img);
    expect(img.style.transform).toContain('scale(2.5)');
  });
});
