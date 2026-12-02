import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/lib/api';
import { useLinkedProfileDocument } from './useLinkedProfileDocument';

const auth = vi.hoisted(() => ({ hasPermissionUrl: vi.fn() }));
const api = vi.hoisted(() => ({ getMyFanProfile: vi.fn(), getMyPlayerProfile: vi.fn() }));

vi.mock('@/layout/context/authcontext', () => ({ useAuth: () => auth }));
vi.mock('@/lib/fans-api', () => ({ getMyFanProfile: api.getMyFanProfile }));
vi.mock('@/lib/players-api', () => ({ getMyPlayerProfile: api.getMyPlayerProfile }));

describe('useLinkedProfileDocument', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        auth.hasPermissionUrl.mockReturnValue(true);
    });

    it('sin permiso no llama a la API', async () => {
        auth.hasPermissionUrl.mockReturnValue(false);
        const { result } = renderHook(() => useLinkedProfileDocument('player'));

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(api.getMyPlayerProfile).not.toHaveBeenCalled();
        expect(result.current.document).toBeNull();
    });

    it('un 404 deja el documento en null', async () => {
        api.getMyFanProfile.mockRejectedValue(new ApiRequestError(404, 'NOT_FOUND', 'no existe'));
        const { result } = renderHook(() => useLinkedProfileDocument('fan'));

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.document).toBeNull();
    });

    it('devuelve documento y nombre del otro perfil', async () => {
        api.getMyPlayerProfile.mockResolvedValue({ documentNumber: '123', fullName: 'Ana Pérez' });
        const { result } = renderHook(() => useLinkedProfileDocument('player'));

        await waitFor(() => expect(result.current.document).toBe('123'));
        expect(result.current.fullName).toBe('Ana Pérez');
    });
});
