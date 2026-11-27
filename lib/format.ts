export function formatMoney(value: number | string | null | undefined) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "Not available";
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

export function labelStatus(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function statusTone(value: string): "success" | "warning" | "danger" | "info" | "neutral" {
  if (["verified", "approved", "paid"].includes(value)) return "success";
  if (["pending", "unsubmitted"].includes(value)) return "warning";
  if (value === "rejected") return "danger";
  return "neutral";
}
