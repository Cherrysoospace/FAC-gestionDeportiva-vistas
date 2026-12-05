import { Tag } from 'primereact/tag';
import { participantTagSeverity } from '@/lib/chat-state';
import { ChatParticipant } from '@/types/sports';

// Etiqueta Hincha / Jugador / Hincha y jugador del mockup.
export default function ParticipantTag({ participant }: { participant: Pick<ChatParticipant, 'type' | 'typeLabel'> }) {
    return <Tag value={participant.typeLabel} severity={participantTagSeverity(participant.type)} rounded className="text-xs" />;
}
