// Rubrik klasifikasi. Hanya tipe `noul` dan `score` yang dipakai karena bentuk
// responsnya sudah terverifikasi. Tipe `score` butuh rubrik berurutan banyak tingkat.

export type Question =
  | { type: "noul"; instructions: string }
  | { type: "score"; criteria: string[] };
export type Topic = { key: string; label: string; description: string };
export type Labels = Record<string, number | null>;

export const NOUL_THRESHOLD = 0.5;

/** Pertanyaan tetap, tidak bergantung pada industri. */
export const FIXED: Record<string, Question> = {
  is_praise: { type: "noul", instructions: "The feedback is mainly positive praise or a recommendation, with no real complaint." },
  is_spam: { type: "noul", instructions: "The feedback is spam, gibberish, advertising, or unrelated to the business." },
  is_suggestion: { type: "noul", instructions: "The author suggests an improvement or addition the business should make (a new service or feature, more staff, better facilities, shorter waiting)." },
  needs_human_reply: {
    type: "noul",
    instructions:
      "The author reports a problem, complaint or bad experience, or asks a direct question, so the business owner should respond. Pure praise, thanks, neutral remarks and general suggestions do NOT need a reply.",
  },
  urgency: {
    type: "score",
    criteria: [
      "Casual comment or praise, no action needed",
      "Minor remark or mild suggestion, nothing is wrong",
      "A real but limited problem or an improvement request worth looking at",
      "A clear complaint about a failed or poor experience that the business should address soon",
      "Serious: harm, health or safety issue, money lost, a public warning to others, or the customer is furious",
    ],
  },
  sentiment: {
    type: "score",
    criteria: [
      "Very negative, angry or hostile",
      "Negative, disappointed",
      "Neutral, mixed or only factual",
      "Positive, satisfied",
      "Very positive, enthusiastic",
    ],
  },
  churn_risk: {
    type: "score",
    criteria: [
      "Happy customer, clearly will return or recommend",
      "Neutral or no signal about coming back",
      "Some dissatisfaction with a specific aspect, but still open to returning",
      "A bad experience: complains about the service itself, warns others, or implies they will not come back",
      "Explicitly leaving: says they will not return, cancels, demands a refund, or switches to a competitor",
    ],
  },
};

export const PRESETS: Record<string, { label: string; topics: Topic[] }> = {
  service: {
    label: "Layanan / klinik / salon",
    topics: [
      { key: "kebersihan", label: "Kebersihan", description: "cleanliness, hygiene, smell, dirty or unsanitized tools and rooms" },
      { key: "antrean_jadwal", label: "Antrean & jadwal", description: "waiting time, queues, booking, rescheduling, cancellations, punctuality" },
      { key: "staf", label: "Staf & sikap", description: "attitude, friendliness, professionalism, skill and care of staff or therapists" },
      { key: "harga_promo", label: "Harga & promo", description: "price, value for money, discounts, promos, vouchers, hidden charges" },
      { key: "hasil", label: "Hasil & efek", description: "results of the treatment or service, effectiveness, side effects, pain" },
      { key: "fasilitas", label: "Fasilitas & suasana", description: "room comfort, air conditioning, music, ambience, location, equipment" },
    ],
  },
  software: {
    label: "Software / aplikasi",
    topics: [
      { key: "bug", label: "Bug & error", description: "crashes, errors, something broken or not working as intended" },
      { key: "performa", label: "Performa", description: "slow, laggy, loading problems, battery or resource use" },
      { key: "ux", label: "Kemudahan pakai", description: "usability, confusing design, hard-to-find functionality" },
      { key: "billing", label: "Tagihan", description: "payments, pricing, subscriptions, charges, refunds" },
      { key: "dukungan", label: "Dukungan", description: "customer support quality, response time, helpfulness" },
      { key: "fitur", label: "Fitur", description: "missing or requested features, integrations, limitations" },
    ],
  },
  restoran: {
    label: "Restoran / kafe",
    topics: [
      { key: "makanan", label: "Makanan & minuman", description: "taste, quality, freshness, portion, menu" },
      { key: "layanan", label: "Layanan", description: "waiters, speed of service, friendliness, order mistakes" },
      { key: "kebersihan", label: "Kebersihan", description: "cleanliness, hygiene, smell, dirty tables or toilets" },
      { key: "harga", label: "Harga", description: "price, value for money, hidden charges" },
      { key: "antrean", label: "Antrean & reservasi", description: "waiting time, queues, reservations, seating" },
      { key: "suasana", label: "Suasana & fasilitas", description: "ambience, noise, comfort, parking, location" },
    ],
  },
};

export const topicQ = (k: string) => `t_${k}`;

export function buildQuestions(topics: Topic[]): Record<string, Question> {
  const q: Record<string, Question> = { ...FIXED };
  for (const t of topics)
    q[topicQ(t.key)] = {
      type: "noul",
      instructions: `The feedback talks about ${t.label}: ${t.description}. Mentioning it, positively or negatively, counts.`,
    };
  return q;
}

export type Derived = {
  category: string;
  topics: string[];
  needsHuman: boolean;
};

/** Turunkan kategori dan daftar topik dari skor mentah. */
export function derive(l: Labels, topics: Topic[]): Derived {
  const hits = topics
    .map((t) => [t.key, l[topicQ(t.key)] ?? 0] as const)
    .filter(([, v]) => v >= NOUL_THRESHOLD)
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);
  const praise = (l.is_praise ?? 0) >= NOUL_THRESHOLD && (l.sentiment ?? 0) >= 2.5;
  let category = "other";
  if ((l.is_spam ?? 0) >= NOUL_THRESHOLD) category = "spam";
  else if (praise) category = "praise";
  else if (hits.length) category = hits[0];
  else if ((l.is_suggestion ?? 0) >= NOUL_THRESHOLD) category = "suggestion";
  return { category, topics: hits, needsHuman: (l.needs_human_reply ?? 0) >= NOUL_THRESHOLD };
}
