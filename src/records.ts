export const stages = [
  ["decision", "Preliminary general meeting", 3],
  ["consultant", "Architect or project consultant", 4],
  ["report", "Project report and member feedback", 5],
  ["tender", "Tender preparation and invitation", 5],
  ["review", "Tender disclosure and review", 6],
  ["selection", "Developer selection meeting", 6],
  ["agreement", "Development agreement", 9],
  ["delivery", "Completion and possession", 9],
] as const;
export type Update = {
  id: string;
  stage: string;
  state: string;
  expected: string;
  actual: string | null;
  reason: string | null;
  note: string;
  evidence: string | null;
  created_at: string;
};
export type Version = {
  id: string;
  document_id: string;
  revision: number;
  category: string;
  title: string;
  restricted: boolean;
  note: string;
  created_at: string;
};
export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });
export const displayDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
export function status(u?: Update) {
  if (!u) return "Not scheduled";
  return !u.actual && u.expected < today() && u.state !== "Delayed"
    ? "Overdue"
    : u.state;
}
export const titleOf = (step: string) =>
  stages.find(([id]) => id === step)?.[1] ?? step;
export const sampleDocs: Version[] = [2, 1].map((revision) => ({
  id: "v" + revision,
  document_id: "tender",
  revision,
  category: "Tender",
  title: "Tender review minutes",
  restricted: false,
  note:
    revision === 2
      ? "Added a request for written bank guarantee details."
      : "Three proposals received for review.",
  created_at: revision === 2 ? "2026-12-14T12:00:00Z" : "2026-12-09T09:00:00Z",
}));
export const sampleUpdates: Update[] = stages
  .slice(0, 5)
  .map(([stage], i) => {
    const day = [
      "2026-05-10",
      "2026-06-02",
      "2026-08-15",
      "2026-10-21",
      "2026-12-12",
    ][i];
    return {
      id: stage,
      stage,
      state: i === 4 ? "Delayed" : "Completed",
      expected: day,
      actual: i === 4 ? null : day,
      reason:
        i === 4
          ? "One developer has yet to provide bank guarantee details."
          : null,
      note: [
        "Meeting minutes recorded.",
        "Project consultant appointed.",
        "Member suggestions incorporated.",
        "Tender released.",
        "Committee requested written clarification.",
      ][i],
      evidence: i === 4 ? "v1" : null,
      created_at: day + "T10:00:00Z",
    };
  })
  .reverse();
