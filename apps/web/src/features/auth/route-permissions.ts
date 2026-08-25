import {
  ACCESS_CONTROL_PAGE_PERMISSIONS,
  PERMISSIONS,
  type PermissionCode,
} from "./permission-codes";

interface RoutePermission {
  matches(pathname: string): boolean;
  anyOf: readonly PermissionCode[];
}

const exact = (path: string) => (pathname: string) => pathname === path;
const within = (path: string) => (pathname: string) => pathname === path || pathname.startsWith(`${path}/`);

const routePermissions: RoutePermission[] = [
  { matches: within("/people/registrations"), anyOf: [PERMISSIONS.RESIDENT_REGISTRATION_REVIEW] },
  { matches: within("/people/resident-updates"), anyOf: [PERMISSIONS.RESIDENT_UPDATE_REQUEST_REVIEW] },
  { matches: within("/people/classifications"), anyOf: [PERMISSIONS.CLASSIFICATION_MANAGE_DEFINITIONS] },
  { matches: within("/people/duplicates"), anyOf: [PERMISSIONS.PEOPLE_MERGE] },
  { matches: exact("/people/new"), anyOf: [PERMISSIONS.PEOPLE_CREATE] },
  { matches: (path) => /^\/people\/[^/]+\/edit$/u.test(path), anyOf: [PERMISSIONS.PEOPLE_UPDATE] },
  { matches: (path) => /^\/people\/[^/]+\/resident-registration$/u.test(path), anyOf: [PERMISSIONS.RESIDENT_REGISTRATION_CREATE] },
  { matches: (path) => /^\/people\/[^/]+\/resident-update$/u.test(path), anyOf: [PERMISSIONS.RESIDENT_UPDATE_REQUEST_CREATE] },
  { matches: within("/people"), anyOf: [PERMISSIONS.PEOPLE_SEARCH_BASIC] },
  { matches: within("/identity/verifications"), anyOf: [PERMISSIONS.IDENTITY_VERIFICATION_REVIEW] },
  { matches: (path) => /^\/accounts\/[^/]+\/sessions$/u.test(path), anyOf: [PERMISSIONS.IDENTITY_SESSION_ADMIN] },
  { matches: within("/accounts"), anyOf: [PERMISSIONS.IDENTITY_ACCOUNT_ADMIN] },
  { matches: within("/access-control/assignments"), anyOf: [PERMISSIONS.ACCESS_CONTROL_VIEW_ASSIGNMENTS] },
  { matches: within("/access-control/change-requests"), anyOf: [PERMISSIONS.ACCESS_CONTROL_APPROVE_CHANGES] },
  { matches: within("/access-control/roles"), anyOf: [PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES] },
  { matches: within("/access-control/positions"), anyOf: [PERMISSIONS.ACCESS_CONTROL_MANAGE_POSITIONS] },
  { matches: within("/access-control/conflict-policies"), anyOf: [PERMISSIONS.ACCESS_CONTROL_MANAGE_CONFLICT_POLICIES] },
  { matches: within("/access-control/bootstrap-governance"), anyOf: [PERMISSIONS.ACCESS_CONTROL_MANAGE_ROLES] },
  { matches: within("/access-control"), anyOf: ACCESS_CONTROL_PAGE_PERMISSIONS },
  { matches: within("/audit"), anyOf: [PERMISSIONS.AUDIT_VIEW] },
];

export function permissionsForStaffPath(pathname: string): readonly PermissionCode[] | undefined {
  return routePermissions.find((requirement) => requirement.matches(pathname))?.anyOf;
}
