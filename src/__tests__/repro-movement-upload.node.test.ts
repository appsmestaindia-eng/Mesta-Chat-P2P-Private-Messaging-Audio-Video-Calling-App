import { describe, expect, it } from 'vitest';
import { movementStageLabel } from '@/components/movements/MovementUploadRing';

describe('movementStageLabel', () => {
  it('maps stages accurately from preparation to publishing', () => {
    expect(movementStageLabel(0)).toBe('Preparing');
    expect(movementStageLabel(5)).toBe('Compressing');
    expect(movementStageLabel(15)).toBe('Encrypting');
    expect(movementStageLabel(30)).toBe('Uploading');
    expect(movementStageLabel(80)).toBe('Uploading');
    expect(movementStageLabel(100)).toBe('Publishing');
  });
});
