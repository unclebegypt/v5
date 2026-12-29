export const language = (ar: boolean) => (en: string, arabic: string) =>
  ar ? arabic : en;
export const number = (n: number) => n.toLocaleString("en-US");
export const date = (iso: string, ar = false) =>
  new Date(iso).toLocaleString(ar ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  });
export const validAlias = (s: string) =>
  s.trim().length >= 2 && s.trim().length <= 28 && safeText(s);
export const safeText = (s: string) =>
  !/@|[\r\n]|[0-9٠-٩][0-9٠-٩ .()+-]{5,}[0-9٠-٩]/.test(s);
const noteLabels: Record<string, string> = {
  "Hair & Styling": "قص وتصفيف الشعر",
  "Fade + Beard": "فيد وتهذيب الدقن",
  "Beard Trim": "تهذيب الدقن",
  "Correction for double entry": "تصحيح تكرار تسجيل",
  "Missed visit": "زيارة لم تُسجّل",
  "Refund correction": "تعديل استرداد",
};
export const localizeNote = (note: string, ar: boolean) =>
  ar ? (noteLabels[note] ?? note) : note;
export function message(e: unknown) {
  return e instanceof Error
    ? e.message.replaceAll("_", " ")
    : "Unable to save. Please try again.";
}
