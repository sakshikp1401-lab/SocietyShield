import type { Version } from "./records";
export type Offer = {
  id: string;
  developer: string;
  area: number | null;
  rent: number | null;
  corpus: number | null;
  shifting: number | null;
  months: number | null;
  guarantee: string | null;
  source: string;
  created_at: string;
};
export type Meeting = {
  id: string;
  held: string;
  total: number;
  recorded: number;
  physical: number;
  video: number;
  approved: number;
  consents: number;
  unknown: number;
};
export type Entry = {
  meeting: string;
  code: string;
  attendance: string;
  decision: string;
  consent: string | null;
};
export type Question = {
  id: string;
  question: string;
  answer: string | null;
  published: boolean;
  assigned?: string;
  created_at: string;
};
export type Participation = {
  offers: Offer[];
  meetings: Meeting[];
  entries: Entry[];
  questions: Question[];
  reviewers: { id: string; role: string }[];
};
export const fields = [
  ["area", "Additional carpet area (sq ft)"],
  ["rent", "Monthly transit rent (₹)"],
  ["corpus", "Corpus per member (₹)"],
  ["shifting", "Shifting allowance (₹)"],
  ["months", "Construction (months)"],
  ["guarantee", "Bank guarantee"],
] as const;
export function checks(m: Meeting) {
  const minimum = Math.ceil((m.total * 51) / 100);
  const pending = m.total - m.recorded;
  return [
    {
      label: "Quorum",
      count: m.physical + m.video,
      goal: Math.ceil((m.total * 2) / 3),
      left: pending,
    },
    {
      label: "Physical presence",
      count: m.physical,
      goal: minimum,
      left: pending,
    },
    {
      label: "Approvals",
      count: m.approved,
      goal: minimum,
      left: pending + m.unknown,
    },
  ].map((x) => ({
    ...x,
    status:
      x.count >= x.goal ? "Count reached" : x.left ? "Incomplete" : "Shortfall",
  }));
}
const stamp = "2026-12-08T10:00:00Z";
export const example: Participation = {
  offers: [
    {
      id: "a",
      developer: "Aster Buildworks",
      area: 165,
      rent: 35000,
      corpus: 450000,
      shifting: 25000,
      months: 30,
      guarantee: "₹4 crore",
      source: "a",
      created_at: stamp,
    },
    {
      id: "b",
      developer: "Cedar Habitat",
      area: 190,
      rent: 32000,
      corpus: 500000,
      shifting: 0,
      months: 36,
      guarantee: null,
      source: "b",
      created_at: stamp,
    },
    {
      id: "c",
      developer: "Saffron Habitat",
      area: 180,
      rent: 37000,
      corpus: 420000,
      shifting: 30000,
      months: 32,
      guarantee: "₹3.5 crore",
      source: "c",
      created_at: stamp,
    },
  ],
  questions: [
    {
      id: "q",
      question: "What bank guarantee has Cedar Habitat offered?",
      answer: null,
      published: false,
      created_at: "2026-12-12T08:00:00Z",
    },
  ],
  meetings: [
    {
      id: "m",
      held: "2026-05-10",
      total: 100,
      recorded: 100,
      physical: 54,
      video: 15,
      approved: 53,
      consents: 47,
      unknown: 0,
    },
  ],
  entries: [],
  reviewers: [],
};
export const sampleOffers: Version[] = example.offers.map((o) => ({
  id: o.id,
  document_id: o.id,
  revision: 1,
  title: o.developer + " proposal",
  category: "Tender",
  restricted: false,
  note: fields
    .map(([k, label]) => label + ": " + (o[k] ?? "Not specified"))
    .join(" · "),
  created_at: stamp,
}));
