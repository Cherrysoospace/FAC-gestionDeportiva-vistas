export type PermissionOperation =
    | 'VER'
    | 'LISTAR'
    | 'CREAR'
    | 'ACTUALIZAR'
    | 'ELIMINAR';

export interface PermissionItem {
    id: number;
    url: string;
    method: string;
    module: string;
    resource: string;
    operation: PermissionOperation;
    operationLabel: string;
}

export interface PermissionResource {
    name: string;
    permissions: PermissionItem[];
}

export interface PermissionModule {
    name: string;
    resources: PermissionResource[];
}

export interface PermissionCatalog {
    modules: PermissionModule[];
    total: number;
}

export interface RoleSummary {
    id: number;
    name: string;
    description: string;
    active: boolean;
}

export interface RolePermissionsAssignment {
    roleId: number;
    roleName: string;
    roleDescription: string;
    roleActive: boolean;
    permissionIds: number[];
    permissions: PermissionItem[];
    totalAssigned: number;
    totalAvailable: number;
}

export interface RoleAccessSummary {
    roleId: number;
    roleName: string;
    roleDescription: string;
    roleActive: boolean;
    usersCount: number;
    assignedCount: number;
    modulesWithAccess: string[];
    permissions?: PermissionItem[];
    totalAvailable: number;
    notAssigned: number;
}

export interface CurrentUser {
    id: number;
    name: string;
    email: string;
    roles: RoleSummary[];
    permissions: PermissionItem[];
}

export interface PermissionRequirement {
    resource: string;
    operation: PermissionOperation;
}

export interface EndpointRequirement {
    url: string;
    method: string;
}

export interface UserSummary {
    id: number;
    name: string;
    email: string;
}

/** Usuario como lo devuelve /api/users (HU-SE-01). */
export interface UserAccount extends UserSummary {
    enabled: boolean;
    authProvider: string;
}

export interface UserFormValues {
    name: string;
    email: string;
    /** Obligatoria al crear; al editar, vacía significa "no cambiar". */
    password: string;
}

/** Perfil de un usuario visto por el administrador. */
export interface UserProfileData {
    id: number;
    phone: string | null;
    birthDate: string | null;
    photoUrl: string | null;
}

/** Roles que el propio usuario puede autoasignarse al completar su perfil. */
export type SelfAssignableRole = 'AFICIONADO' | 'JUGADOR';

export interface UserRoleAssignment {
    id: number;
    userId: number;
    role: RoleSummary;
}

export interface UserWithRoles extends UserSummary {
    roles: UserRoleAssignment[];
}

export interface RoleFormValues {
    name: string;
    description: string;
    active: boolean;
}

export interface RoleUserItem {
    id: number;
    roleId: number;
    user: UserAccount;
}

export interface PermissionFormValues {
    url: string;
    method: string;
    // Vacíos: el backend los deduce de la URL
    module: string;
    resource: string;
}

export interface PermissionRecord {
    id: number;
    url: string;
    method: string;
    module: string | null;
    resource: string | null;
}

export interface PermissionRoleAssignment {
    id: number;
    permissionId: number;
    role: RoleSummary;
}
