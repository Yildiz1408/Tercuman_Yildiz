// Vercel Functions akzeptieren max. 4,5 MB pro Request — inkl. Formularfelder.
export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png", ".gif", ".webp", ".heic", ".heif"];

export function isAllowedAttachment(fileName: string) {
  const name = fileName.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext));
}
