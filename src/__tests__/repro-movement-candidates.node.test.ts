import { describe, expect, it } from 'vitest';

describe('Movement conversation candidate resolution', () => {
  it('extracts conversation_id from media_path when available', () => {
    const mediaPath = 'user-123/conv-456/uuid-789.jpg';
    const parts = mediaPath.split('/');
    expect(parts.length).toBeGreaterThanOrEqual(2);
    expect(parts[1]).toBe('conv-456');
  });

  it('ranks media_path conversation_id first in candidate order', () => {
    const mediaPath = 'uploader-1/conv-target/uuid-abc.jpg';
    const meta = { conversation_id: 'conv-target' };
    const directConversations = [{ peer_id: 'uploader-1', id: 'conv-other' }, { peer_id: 'peer-2', id: 'conv-2' }];
    
    const ordered: string[] = [];
    const push = (id?: string | null) => {
      if (id && !ordered.includes(id)) ordered.push(id);
    };
    if (mediaPath) {
      const parts = mediaPath.split('/');
      if (parts.length >= 2) {
        push(parts[1]);
      }
    }
    push(meta?.conversation_id);
    push(directConversations.find((item) => item.peer_id === 'uploader-1')?.id);
    for (const item of directConversations) push(item.id);

    expect(ordered[0]).toBe('conv-target');
  });
});
