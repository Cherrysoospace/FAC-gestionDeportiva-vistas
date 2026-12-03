'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { Message } from 'primereact/message';
import { Skeleton } from 'primereact/skeleton';
import { Tag } from 'primereact/tag';
import { Toast } from 'primereact/toast';
import ActiveTag from '@/components/ui/ActiveTag';
import EmptyState from '@/components/ui/EmptyState';
import PageHeader from '@/components/ui/PageHeader';
import { useAuth } from '@/layout/context/authcontext';
import ProtectedRoute from '@/layout/ProtectedRoute';
import { resolveLinkedDocumentField } from '@/lib/linked-profile';
import { MY_PLAYER_REGISTER_ENDPOINT, MY_PLAYER_UPDATE_ENDPOINT, MY_PLAYER_VIEW_ENDPOINTS } from '@/lib/player-constants';
import { MyPlayerFormValues, toMyPlayerFormValues, toRegisterMyPlayerPayload, toUpdateMyPlayerPayload, validateMyPlayerForm } from '@/lib/player-form';
import { ActionResult } from '@/types/action';
import { EndpointRequirement } from '@/types/security';
import { useLinkedProfileDocument } from '../hooks/useLinkedProfileDocument';
import PlayerFormFields from '../jugadores/components/PlayerFormFields';
import { useMyPlayerProfile } from './hooks/useMyPlayerProfile';

export default function MyPlayerProfilePage() {
    return (
        <ProtectedRoute requiredEndpoints={MY_PLAYER_VIEW_ENDPOINTS}>
            <MyPlayerProfileContent />
        </ProtectedRoute>
    );
}

function MyPlayerProfileContent() {
    const toast = useRef<Toast>(null);
    const { user, hasPermissionUrl } = useAuth();

    const can = (...endpoints: EndpointRequirement[]) => endpoints.every((endpoint) => hasPermissionUrl(endpoint.url, endpoint.method));
    const canRegister = can(MY_PLAYER_REGISTER_ENDPOINT);
    const canUpdate = can(MY_PLAYER_UPDATE_ENDPOINT);

    const { player, notRegistered, loading, error, reload, registerProfile, updateProfile } = useMyPlayerProfile();

    // Documento único por persona: se toma del perfil de aficionado si existe
    const { document: fanDocument, fullName: fanFullName } = useLinkedProfileDocument('fan');
    const documentField = resolveLinkedDocumentField('fan', fanDocument, notRegistered);

    const userName = user?.name ?? '';
    const userEmail = user?.email ?? '';

    const [values, setValues] = useState<MyPlayerFormValues>(toMyPlayerFormValues(null, userName, userEmail));
    const [submitted, setSubmitted] = useState(false);
    const [saving, setSaving] = useState(false);
    const [serverError, setServerError] = useState<string | null>(null);

    useEffect(() => {
        const base = toMyPlayerFormValues(player, userName, userEmail);
        // Sin ficha propia: prellenar con los datos del perfil de aficionado
        setValues(player ? base : { ...base, documentNumber: fanDocument ?? base.documentNumber, fullName: base.fullName || fanFullName || '' });
        setSubmitted(false);
        setServerError(null);
    }, [player, userName, userEmail, fanDocument, fanFullName]);

    const notify = (result: ActionResult, successText: string) =>
        toast.current?.show(result.ok ? { severity: 'success', summary: 'Listo', detail: successText, life: 3000 } : { severity: 'error', summary: 'No se pudo completar', detail: result.error, life: 6000 });

    const errors = validateMyPlayerForm(values);
    const visibleErrors = submitted ? errors : {};

    const profileInactive = player !== null && !player.active;
    const canSubmitForm = notRegistered ? canRegister : canUpdate && !profileInactive;

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        setSubmitted(true);
        setServerError(null);
        if (Object.keys(errors).length > 0 || !canSubmitForm) return;

        setSaving(true);
        const result = player ? await updateProfile(toUpdateMyPlayerPayload(player, values)) : await registerProfile(toRegisterMyPlayerPayload(values));
        setSaving(false);

        // 409 (documento o correo repetido) y demás reglas: Toast. Errores por campo: el formulario.
        if (result.ok || !result.validation) notify(result, player ? 'Tus datos de jugador fueron actualizados.' : 'Tu perfil de jugador quedó registrado.');
        else setServerError(result.error ?? 'Revisa los datos de tu perfil de jugador');
    };

    return (
        <>
            <Toast ref={toast} />
            <PageHeader
                title="Mi perfil de jugador"
                subtitle="Registra o actualiza tu ficha personal y deportiva de jugador."
                breadcrumb={[{ label: 'Inicio', href: '/' }, { label: 'Mi perfil de jugador' }]}
            />

            {error && (
                <div className="flex flex-column sm:flex-row sm:align-items-center gap-3 mb-4">
                    <Message severity="error" text={error} className="w-full" />
                    <Button label="Reintentar" icon="pi pi-refresh" outlined onClick={reload} />
                </div>
            )}

            {loading && !player && !notRegistered && <Skeleton height="18rem" className="mb-4" />}

            {!loading && !error && (
                <div className="card mb-4">
                    <div className="flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                        <h5 className="m-0">{notRegistered ? 'Registrar perfil de jugador' : 'Mis datos de jugador'}</h5>
                        {player && (
                            <div className="flex flex-wrap align-items-center gap-2">
                                <ActiveTag active={player.active} />
                                <Tag value={`${player.age} años`} severity="info" />
                            </div>
                        )}
                    </div>

                    {notRegistered && (
                        <Message severity="info" text="Aún no tienes una ficha de jugador vinculada a tu cuenta. Completa este formulario para registrarla." className="w-full mb-3" />
                    )}

                    {profileInactive && (
                        <Message severity="warn" text="Tu perfil de jugador se encuentra inactivo. Comunícate con un administrador deportivo para reactivarlo." className="w-full mb-3" />
                    )}

                    {notRegistered && !canRegister ? (
                        <EmptyState icon="pi-lock" title="No tienes permiso para registrar tu perfil de jugador." />
                    ) : (
                        <form onSubmit={handleSubmit} className="p-fluid" noValidate>
                            {serverError && <Message severity="error" text={serverError} className="w-full mb-3" />}

                            <PlayerFormFields
                                values={values}
                                errors={visibleErrors}
                                onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
                                disabled={!canSubmitForm}
                                documentDisabled={documentField.locked}
                                documentHint={documentField.hint}
                                email={{ value: values.email, error: visibleErrors.email, onChange: (email) => setValues((current) => ({ ...current, email })) }}
                            />

                            {player && (
                                <div className="flex flex-wrap align-items-center gap-2 mb-3">
                                    <span className="text-color-secondary">Equipos vigentes:</span>
                                    {player.currentTeams.length > 0 ? player.currentTeams.map((team) => <Tag key={team.id} value={team.name} severity="success" />) : <span>Sin equipo</span>}
                                </div>
                            )}

                            {canSubmitForm && (
                                <div className="flex justify-content-end mt-2">
                                    <Button type="submit" label={notRegistered ? 'Registrar perfil' : 'Guardar cambios'} icon="pi pi-check" className="w-auto" loading={saving} />
                                </div>
                            )}
                        </form>
                    )}
                </div>
            )}
        </>
    );
}
