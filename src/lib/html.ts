import DOMPurify from "dompurify";

// The server stores legal HTML exactly as sent, so anything we render back
// goes through DOMPurify first (strips <script>, on* handlers, javascript: URLs).
export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });
}

// An "empty" editor still produces markup like <p></p> or <p><br></p>.
// Treat it as empty unless there's visible text or an image.
export function isBlankHtml(html: string): boolean {
  if (!html.trim()) return true;
  const doc = new DOMParser().parseFromString(sanitizeHtml(html), "text/html");
  const text = (doc.body.textContent ?? "").replace(/\u00a0/g, " ").trim();
  return text.length === 0 && doc.body.querySelector("img") === null;
}

// Rough request size, to catch the 5 MB API limit before sending.
export function jsonByteSize(value: unknown): number {
  return new Blob([JSON.stringify(value)]).size;
}
