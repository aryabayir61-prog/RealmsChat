import type { Realm, RealmMember, RealmPermission, RealmRole } from './types';

export const ALL_REALM_PERMISSIONS: readonly RealmPermission[] = [
  'manageChannels',
  'manageRoles',
  'manageServer',
  'manageMessages',
  'kickMembers',
] as const;

export const ROLE_COLOR_PALETTE = [
  '#99AAB5',
  '#5865F2',
  '#57F287',
  '#FEE75C',
  '#EB459E',
  '#ED4245',
  '#FAA61A',
  '#1ABC9C',
  '#9B59B6',
] as const;

export function isValidRealmPermission(value: string): value is RealmPermission {
  return (ALL_REALM_PERMISSIONS as readonly string[]).includes(value);
}

export function sanitizeRolePermissions(raw: unknown): RealmPermission[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<RealmPermission>();
  for (const item of raw) {
    if (typeof item === 'string' && isValidRealmPermission(item)) {
      unique.add(item);
    }
  }
  return Array.from(unique);
}

export function computePermissionsForRoleIds(
  roleIds: string[],
  roles: RealmRole[]
): RealmPermission[] {
  if (roleIds.length === 0 || roles.length === 0) return [];
  const roleMap = new Map(roles.map((r) => [r.id, r]));
  const perms = new Set<RealmPermission>();
  for (const rid of roleIds) {
    const role = roleMap.get(rid);
    if (role) {
      for (const p of role.permissions) {
        if (isValidRealmPermission(p)) perms.add(p);
      }
    }
  }
  return Array.from(perms);
}

export function getMemberPermissions(realm: Realm | undefined, userId: string): Set<RealmPermission> {
  if (!realm) return new Set();
  if (realm.ownerId === userId) {
    return new Set(ALL_REALM_PERMISSIONS);
  }
  const member: RealmMember | undefined = realm.members.find((m) => m.userId === userId);
  if (!member) return new Set();
  if (member.role === 'owner') {
    return new Set(ALL_REALM_PERMISSIONS);
  }

  const roleIds = member.roleIds ?? [];
  const roles = realm.roles ?? [];
  if (roles.length > 0 && roleIds.length > 0) {
    return new Set(computePermissionsForRoleIds(roleIds, roles));
  }
  return new Set(sanitizeRolePermissions(member.permissions));
}

export function hasRealmPermission(
  realm: Realm | undefined,
  userId: string,
  perm: RealmPermission
): boolean {
  return getMemberPermissions(realm, userId).has(perm);
}

export function getMemberTopRole(realm: Realm | undefined, userId: string): RealmRole | null {
  if (!realm || !realm.roles || realm.roles.length === 0) return null;
  const member = realm.members.find((m) => m.userId === userId);
  const roleIds = member?.roleIds ?? [];
  if (roleIds.length === 0) return null;

  const assignedSet = new Set(roleIds);
  const assigned = realm.roles
    .filter((r) => assignedSet.has(r.id))
    .sort((a, b) => a.position - b.position || a.createdAt - b.createdAt);

  return assigned[0] ?? null;
}
