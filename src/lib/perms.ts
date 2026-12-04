import type { Role } from "./types";

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  project_manager: "Project manager",
  site_engineer: "Site engineer",
  purchase: "Purchase team",
  finance: "Finance",
};

const A: Role[] = ["admin"];
const AP: Role[] = ["admin", "project_manager"];

// Mirrors the role table in the product brief. The database RLS policies are the real enforcement;
// this only decides what to show.
const MATRIX = {
  createProject: AP,
  manageBoq: AP,
  assignTasks: AP,
  submitProgress: [...AP, "site_engineer"],
  requestMaterial: [...AP, "site_engineer", "purchase"],
  approveRequests: AP,
  createPO: ["admin", "purchase"],
  receiveMaterial: [...AP, "site_engineer", "purchase"],
  manageMasters: [...AP, "purchase"],
  submitExpense: ["admin", "project_manager", "site_engineer", "purchase", "finance"],
  approveExpense: ["admin", "project_manager", "finance"],
  viewFinance: ["admin", "project_manager", "finance"],
  manageUsers: A,
  raiseSnag: [...AP, "site_engineer"],
  verifySnag: AP,
  manageDocs: [...AP, "site_engineer"],
} satisfies Record<string, Role[]>;

export type Action = keyof typeof MATRIX;
export const can = (role: Role, action: Action) => (MATRIX[action] as Role[]).includes(role);
