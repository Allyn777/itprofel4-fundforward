export function isAgeBetween(dateOfBirth: string, minimumAge: number, maximumAge: number, today = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);
  if (!match) return false;

  const birthYear = Number(match[1]);
  const birthMonth = Number(match[2]);
  const birthDay = Number(match[3]);
  const parsed = new Date(Date.UTC(birthYear, birthMonth - 1, birthDay));
  if (
    parsed.getUTCFullYear() !== birthYear
    || parsed.getUTCMonth() !== birthMonth - 1
    || parsed.getUTCDate() !== birthDay
  ) return false;

  const manilaParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(today);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(manilaParts.find((item) => item.type === type)?.value);
  const currentYear = part("year");
  const currentMonth = part("month");
  const currentDay = part("day");
  let age = currentYear - birthYear;
  if (currentMonth < birthMonth || (currentMonth === birthMonth && currentDay < birthDay)) age -= 1;

  return age >= minimumAge && age <= maximumAge;
}

export function hasValidImageSignature(mimeType: string, signature: Uint8Array) {
  if (mimeType === "image/jpeg") {
    return signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return signature.length >= 8
      && signature[0] === 0x89 && signature[1] === 0x50
      && signature[2] === 0x4e && signature[3] === 0x47
      && signature[4] === 0x0d && signature[5] === 0x0a
      && signature[6] === 0x1a && signature[7] === 0x0a;
  }
  return false;
}
