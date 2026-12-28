export interface TeamMember {
  id: string;
  firstName: string;
  lastName?: string | null;
}

/** "Vikram" · "Vikram & Meena" · "Vikram, Meena & 2 more". */
export function teamLabel(team: TeamMember[], fallback = 'Your volunteer'): string {
  const names = team.map((m) => m.firstName?.trim()).filter(Boolean) as string[];
  if (names.length === 0) return fallback;
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names[0]}, ${names[1]} & ${names.length - 2} more`;
}

/** "has" for one person, "have" for a team. */
export const hasOrHave = (team: TeamMember[]) => (team.length > 1 ? 'have' : 'has');

/** Teammates other than me, as "Meena" / "Meena & Ravi". null when it's a solo job. */
export function teammatesLabel(team: TeamMember[], myId: string | null | undefined): string | null {
  if (team.length < 2) return null; // solo job: never "Team job with <me>"
  const others = team.filter((m) => m.id !== myId);
  return others.length ? teamLabel(others) : null;
}
