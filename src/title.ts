import { formatValue } from "./deck";

export function panelTitle(key: string, value: unknown, filename: string) {
  if (!key || key === "filename" || value == null) return filename;
  const text = titleText(key, value) ?? formatValue(value);
  return text.trim() || filename;
}

/** Undefined means the property cannot safely be edited as one line. */
export function titleText(key: string, value: unknown): string | undefined {
  if (key !== "aliases" && key.toLowerCase() !== "title") return;
  if (key === "aliases" && Array.isArray(value)) value = value[0];
  if (value == null) return "";
  if (typeof value === "string" && !/[\r\n]/.test(value)) return value;
}

export function writeTitle(
  fm: Record<string, unknown>,
  key: string,
  original: string,
  next: string,
) {
  if (titleText(key, fm[key]) !== original) throw Error("Slide title changed. Please try again.");
  if (!next.trim()) throw Error("Enter a slide title.");
  if (key === "aliases") {
    const aliases: unknown[] = Array.isArray(fm.aliases) ? fm.aliases : [];
    fm.aliases = [next, ...aliases.slice(1)];
  } else fm[key] = next;
}
