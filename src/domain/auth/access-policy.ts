export type PlatformRoleValue = "USER" | "PLATFORM_ADMIN";
export type MembershipRoleValue = "OWNER" | "ACCOUNTANT" | "VIEWER";

export function canAccessPlatformAdmin(role: PlatformRoleValue): boolean {
  return role === "PLATFORM_ADMIN";
}

export function canMutateCompanyData(role: MembershipRoleValue): boolean {
  return role === "OWNER" || role === "ACCOUNTANT";
}
