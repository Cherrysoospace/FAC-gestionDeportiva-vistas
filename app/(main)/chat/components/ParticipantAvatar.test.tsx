import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import ParticipantAvatar from './ParticipantAvatar';

describe('ParticipantAvatar', () => {
    afterEach(cleanup);

    it('muestra la foto subida completando la URL relativa con ms_security', () => {
        render(<ParticipantAvatar fullName="Mateo Rivera" photoUrl="/api/profile/photos/mateo.png" />);
        const img = screen.getByAltText('Foto de Mateo Rivera') as HTMLImageElement;
        expect(img.src).toMatch(/^https?:\/\/.+\/api\/profile\/photos\/mateo\.png$/);
    });

    it('usa tal cual la foto absoluta de Google o Discord', () => {
        render(<ParticipantAvatar fullName="Sofía Mendoza" photoUrl="https://lh3.googleusercontent.com/a/sofia" />);
        expect((screen.getByAltText('Foto de Sofía Mendoza') as HTMLImageElement).src).toBe('https://lh3.googleusercontent.com/a/sofia');
    });

    it('sin foto muestra las iniciales', () => {
        render(<ParticipantAvatar fullName="Carlos Torres" photoUrl={null} />);
        expect(screen.getByLabelText('Iniciales de Carlos Torres').textContent).toBe('CT');
        expect(screen.queryByRole('img')).toBeNull();
    });

    it('si la foto no carga vuelve a las iniciales', () => {
        render(<ParticipantAvatar fullName="Diego Morales" photoUrl="/api/profile/photos/rota.png" />);
        fireEvent.error(screen.getByAltText('Foto de Diego Morales'));
        expect(screen.getByLabelText('Iniciales de Diego Morales').textContent).toBe('DM');
    });
});
