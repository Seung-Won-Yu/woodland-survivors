// Small helpers for words on screen.
export const esc = (t) =>
  String(t).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
// Pick the particle by the last syllable's final consonant: josa('로켓', '을/를') is 로켓을.
export function josa(word, pair) {
  const [closed, open] = pair.split('/');
  return word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? closed : open);
}
export const clock = (t) =>
  `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
