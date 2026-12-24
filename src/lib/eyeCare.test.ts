import { beforeEach, describe, expect, it } from 'vitest';
import { EYE_CARE_KEY, readEyeCare, saveEyeCare } from './eyeCare';

beforeEach(() => localStorage.clear());

describe('eye care setting', () => {
  it('defaults to off and only accepts explicit on', () => {
    expect(readEyeCare()).toBe(false);
    localStorage.setItem(EYE_CARE_KEY, 'yes');
    expect(readEyeCare()).toBe(false);
    localStorage.setItem(EYE_CARE_KEY, '1');
    expect(readEyeCare()).toBe(true);
  });

  it('persists both states through localStorage', () => {
    expect(saveEyeCare(true)).toBe(true);
    expect(readEyeCare()).toBe(true);
    expect(saveEyeCare(false)).toBe(true);
    expect(readEyeCare()).toBe(false);
    expect(localStorage.getItem(EYE_CARE_KEY)).toBe('0');
  });
});
