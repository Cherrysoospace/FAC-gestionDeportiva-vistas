import { apiFetch } from './api';
import { SelfAssignableRole, UserRoleAssignment } from '@/types/security';

const MY_ROLES = '/api/profile/me/roles';

export function assignMyRole(role: SelfAssignableRole): Promise<UserRoleAssignment[]> {
    return apiFetch<UserRoleAssignment[]>(MY_ROLES, {
        method: 'POST',
        body: JSON.stringify({ role })
    });
}
