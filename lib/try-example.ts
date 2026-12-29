/**
 * "Try this" links inside the examples talk to the tool form above them.
 * The form reads ?style= only when it mounts, so a link on the same page
 * changed the address but not the form. An event works every time, also when
 * the visitor picks the same example twice.
 */
/** `photo` is the sample picture the prompt was written for. */
export type TryDetail = { styleId?: string; prompt?: string; photo?: string; exampleId?: string };
const EVENT = "textphoto:try";

export function sendTry(detail: TryDetail): void {
  window.dispatchEvent(new CustomEvent<TryDetail>(EVENT, { detail }));
}

export function onTry(handler: (detail: TryDetail) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<TryDetail>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
