import { useEffect, useState } from 'react';
import { Avatar, AvatarProps } from 'primereact/avatar';
import AvatarPhoto from '@/components/ui/AvatarPhoto';
import { getInitials } from '@/lib/format';

interface ParticipantAvatarProps {
    fullName: string;
    photoUrl: string | null;
    size?: AvatarProps['size'];
}

// Foto de perfil del participante (ms_security); sin foto o si no carga, sus iniciales.
// La URL relativa la completa AvatarPhoto (resolveApiUrl), igual que en el perfil.
export default function ParticipantAvatar({ fullName, photoUrl, size }: ParticipantAvatarProps) {
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [photoUrl]);

    if (photoUrl && !failed) {
        return <AvatarPhoto photoUrl={photoUrl} alt={`Foto de ${fullName}`} size={size} className="flex-shrink-0" onError={() => setFailed(true)} />;
    }
    return <Avatar label={getInitials(fullName)} shape="circle" size={size} className="flex-shrink-0" aria-label={`Iniciales de ${fullName}`} />;
}
