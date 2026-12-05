import { FormEvent, forwardRef, useState } from 'react';
import { Avatar } from 'primereact/avatar';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { Message } from 'primereact/message';
import { CHAT_PRIVACY_NOTE } from '@/lib/chat-constants';
import { validateRecipientEmail } from '@/lib/chat-form';
import { normalizeEmail } from '@/lib/email';
import { getInitials } from '@/lib/format';
import { RecipientPreview } from '@/types/sports';
import ParticipantTag from './ParticipantTag';

interface StartConversationPanelProps {
    canPreview: boolean;
    canStart: boolean;
    onPreview: (email: string) => Promise<{ recipient?: RecipientPreview; error?: string }>;
    onStart: (email: string) => Promise<{ ok: boolean; created?: boolean; error?: string }>;
}

// Columna "Iniciar conversación" (criterios 3, 4 y 7).
const StartConversationPanel = forwardRef<HTMLInputElement, StartConversationPanelProps>(function StartConversationPanel({ canPreview, canStart, onPreview, onStart }, emailRef) {
    const [email, setEmail] = useState('');
    const [fieldError, setFieldError] = useState<string | null>(null);
    const [serverError, setServerError] = useState<string | null>(null);
    const [recipient, setRecipient] = useState<RecipientPreview | null>(null);
    const [checking, setChecking] = useState(false);
    const [starting, setStarting] = useState(false);

    // Vista previa del destinatario (nombre y tipo) al validar el correo
    const preview = async () => {
        const invalid = validateRecipientEmail(email);
        setFieldError(invalid);
        setServerError(null);
        setRecipient(null);
        if (invalid || !canPreview) return;
        setChecking(true);
        const result = await onPreview(normalizeEmail(email));
        setChecking(false);
        if (result.recipient) setRecipient(result.recipient);
        else setServerError(result.error ?? 'No se pudo validar el destinatario');
    };

    const start = async (event: FormEvent) => {
        event.preventDefault();
        const invalid = validateRecipientEmail(email);
        setFieldError(invalid);
        setServerError(null);
        if (invalid) return;
        setStarting(true);
        const result = await onStart(normalizeEmail(email));
        setStarting(false);
        if (result.ok) {
            setEmail('');
            setRecipient(null);
        } else {
            setServerError(result.error ?? 'No se pudo iniciar la conversación');
        }
    };

    return (
        <div className="card h-full flex flex-column mb-0">
            <h5 className="mt-0 mb-3">Iniciar conversación</h5>
            <form onSubmit={start} className="p-fluid" noValidate>
                <div className="field">
                    <label htmlFor="chat-recipient-email">
                        Correo electrónico del destinatario <span className="text-red-500">*</span>
                    </label>
                    <InputText
                        id="chat-recipient-email"
                        ref={emailRef}
                        type="email"
                        value={email}
                        placeholder="juan.perez@ejemplo.com"
                        onChange={(event) => {
                            setEmail(event.target.value);
                            setRecipient(null);
                            setServerError(null);
                            setFieldError(null);
                        }}
                        onBlur={() => {
                            if (email.trim()) void preview();
                        }}
                        className={fieldError ? 'p-invalid' : undefined}
                        disabled={!canStart}
                    />
                    {fieldError && <small className="p-error">{fieldError}</small>}
                </div>

                {checking && <small className="block text-600 mb-3">Buscando destinatario…</small>}

                {recipient && (
                    <div className="flex align-items-center gap-3 p-3 mb-3 border-1 surface-border border-round" aria-label="Destinatario">
                        <Avatar label={getInitials(recipient.fullName)} shape="circle" size="large" />
                        <div className="flex flex-column gap-1">
                            <span className="font-semibold">{recipient.fullName}</span>
                            <span>
                                <ParticipantTag participant={recipient} />
                            </span>
                            {recipient.conversationId !== null && <small className="text-600">Ya conversan: se abrirá la conversación existente.</small>}
                        </div>
                    </div>
                )}

                {serverError && <Message severity="error" text={serverError} className="w-full mb-3 justify-content-start" />}

                {canStart && <Button type="submit" label={recipient?.conversationId ? 'Continuar chat' : 'Iniciar chat'} loading={starting} />}
            </form>

            <div className="flex align-items-start gap-2 mt-4 pt-3 border-top-1 surface-border text-600">
                <i className="pi pi-info-circle mt-1" aria-hidden="true" />
                <small>{CHAT_PRIVACY_NOTE}</small>
            </div>
        </div>
    );
});

export default StartConversationPanel;
