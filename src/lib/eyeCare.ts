export const EYE_CARE_KEY = 'hidden-reader-eye-care';

export function readEyeCare(): boolean {
  try {
    return localStorage.getItem(EYE_CARE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveEyeCare(enabled: boolean): boolean {
  try {
    localStorage.setItem(EYE_CARE_KEY, enabled ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}
