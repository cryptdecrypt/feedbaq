/** What each agent role may read. An agent can only read these and file proposals; it never changes anything itself. */
export const ROLES = {
  support: { label: "Customer service", reads: ["customers", "bugs"] },
  maintenance: { label: "Maintenance", reads: ["overview", "system", "connectors", "bugs"] },
  business: { label: "Business and billing", reads: ["overview", "customers", "orders"] },
} as const;
export type Role = keyof typeof ROLES;
export const KINDS = { reply: "Reply to a customer", task: "Task or fix", note: "Observation" } as const;
export type Kind = keyof typeof KINDS;
export const isRole = (r: string): r is Role => r in ROLES;
export const maskEmail = (e: string | null) => (e ? e.replace(/^(.{1,2})[^@]*@/, "$1***@") : null);
