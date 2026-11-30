export function saveFeedback(storage, {id, category, mode, resolved}, enabled) {
  if (!enabled) return false;
  try {
    const previous = JSON.parse(storage.getItem('ceuma-feedback-v2') || '[]');
    const record = {id, category, mode, resolved:!!resolved, at:new Date().toISOString()};
    storage.setItem('ceuma-feedback-v2', JSON.stringify([...(Array.isArray(previous)?previous:[]).slice(-499),record]));
    return true;
  } catch { return false; }
}
