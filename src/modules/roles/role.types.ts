import type { PermissionCode, RoleName } from "@/modules/authorization/constants";

export interface PermissionDTO {
  id: string;
  code: PermissionCode;
  name: string;
  description: string | null;
}

export interface RoleWithPermissionsDTO {
  id: string;
  name: RoleName;
  description: string | null;
  userCount: number;
  permissions: PermissionDTO[];
  permissionCodes: PermissionCode[];
  createdAt: string;
}

export interface PermissionMatrixDTO {
  roles: RoleWithPermissionsDTO[];
  permissions: PermissionDTO[];
  coreAdminPermissions: readonly PermissionCode[];
}
