import type { MinutesStudentEntry } from "@/modules/minutes/minutes.types";

/**
 * Strips Vietnamese diacritics (including đ/Đ), lowercases, and normalizes whitespace
 * so names like "a nguyễn" and "Nguyễn Văn A" can be compared reliably.
 */
export function normalizeVietnameseName(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeName(input: string): string[] {
  const normalized = normalizeVietnameseName(input);
  return normalized ? normalized.split(" ") : [];
}

/**
 * Matches a meeting participant (whose display name on the web may be shortened or reordered,
 * e.g. "a nguyễn" vs "Nguyễn Văn A") against the admin-configured student roster.
 */
export function matchParticipantToRoster(
  participant: { userId?: string | null; fullName: string; email?: string | null },
  roster: MinutesStudentEntry[]
): MinutesStudentEntry | null {
  if (roster.length === 0) return null;

  // 1. Exact userId link
  if (participant.userId) {
    const byId = roster.find((entry) => entry.userId && entry.userId === participant.userId);
    if (byId) return byId;
  }

  const pNormalized = normalizeVietnameseName(participant.fullName);
  if (!pNormalized) return null;

  // 2. Exact accent-insensitive full name match
  const exactName = roster.find(
    (entry) => normalizeVietnameseName(entry.fullName) === pNormalized
  );
  if (exactName) return exactName;

  // 3. Token inclusion match: handles reordered or middle-name-omitted names
  //    e.g., participant "A Nguyen" (tokens: ["a", "nguyen"]) matches roster "Nguyen Van A" (tokens: ["nguyen", "van", "a"])
  const pTokens = tokenizeName(participant.fullName);
  if (pTokens.length > 0) {
    let bestMatch: { entry: MinutesStudentEntry; score: number } | null = null;

    for (const entry of roster) {
      const rTokens = tokenizeName(entry.fullName);
      if (rTokens.length === 0) continue;

      const rSet = new Set(rTokens);
      const pSet = new Set(pTokens);

      const allParticipantTokensInRoster = pTokens.every((t) => rSet.has(t));
      const allRosterTokensInParticipant = rTokens.every((t) => pSet.has(t));

      if (allParticipantTokensInRoster || allRosterTokensInParticipant) {
        const overlap = pTokens.filter((t) => rSet.has(t)).length;
        const score = overlap * 10 - Math.abs(rTokens.length - pTokens.length);
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = { entry, score };
        }
      }
    }

    if (bestMatch) return bestMatch.entry;
  }

  // 4. Fallback: email local-part contains or matches studentCode (e.g., "minhntce180111@..." -> "CE180111")
  if (participant.email) {
    const localPart = participant.email.split("@")[0]?.toLowerCase() ?? "";
    if (localPart) {
      const byStudentCode = roster.find(
        (entry) =>
          entry.studentCode.trim().length > 0 &&
          localPart.includes(entry.studentCode.trim().toLowerCase())
      );
      if (byStudentCode) return byStudentCode;
    }
  }

  return null;
}

export function resolveParticipantsWithRoster(
  participants: Array<{ userId: string; fullName: string; email: string }>,
  roster: MinutesStudentEntry[],
  excludedNames: string[] = []
): MinutesStudentEntry[] {
  const excludedNormalized = new Set(
    excludedNames.map((name) => normalizeVietnameseName(name)).filter(Boolean)
  );

  const resolved: MinutesStudentEntry[] = [];
  const seenKeys = new Set<string>();

  for (const participant of participants) {
    if (excludedNormalized.has(normalizeVietnameseName(participant.fullName))) {
      continue;
    }

    const matched = matchParticipantToRoster(participant, roster);
    if (matched) {
      if (excludedNormalized.has(normalizeVietnameseName(matched.fullName))) {
        continue;
      }
      const key = matched.userId ?? `${normalizeVietnameseName(matched.fullName)}|${matched.studentCode}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        resolved.push({
          userId: matched.userId ?? participant.userId,
          fullName: matched.fullName,
          studentCode: matched.studentCode,
        });
      }
    } else {
      const key = participant.userId ?? normalizeVietnameseName(participant.fullName);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        resolved.push({
          userId: participant.userId,
          fullName: participant.fullName,
          studentCode: "",
        });
      }
    }
  }

  return resolved;
}

export function formatDurationForMinutes(startMinute: number, endMinute: number): string {
  const diff = Math.max(0, endMinute - startMinute);
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hours > 0 && mins > 0) {
    return `${hours} hours ${mins} minutes`;
  }
  if (hours > 0) {
    return `${hours} hours 0 minutes`;
  }
  return `${mins} minutes`;
}

export function formatDateDdMmYyyy(dateYmd: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateYmd.trim());
  if (!match) return dateYmd;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function buildDefaultMinutesTitle(meetingTitle: string): string {
  const trimmed = meetingTitle.trim();
  if (!trimmed) {
    return "MEETING MINUTES – GRADUATION PROJECT GUIDANCE";
  }
  if (/meeting minutes/i.test(trimmed) || /biên bản/i.test(trimmed)) {
    return trimmed;
  }
  return `MEETING MINUTES – ${trimmed.toUpperCase()}`;
}

export function buildDefaultMinutesFileName(meetingTitle: string, dateYmd: string): string {
  const base = meetingTitle.trim() || "Meeting-Minutes";
  const datePart = formatDateDdMmYyyy(dateYmd).replace(/\//g, "-");
  const combined = datePart ? `${base} (${datePart})` : base;
  return sanitizeMinutesFileName(combined);
}

export function sanitizeMinutesFileName(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\.docx$/i, "")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "Meeting-Minutes";
}
