'use client';

import React, { useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputSwitch } from 'primereact/inputswitch';
import { Message } from 'primereact/message';
import { FormActionResult } from '@/lib/form-action';
import { PlayerFormValues, toPlayerFormValues, validatePlayerForm } from '@/lib/player-form';
import { Player } from '@/types/sports';
import PlayerFormFields from './PlayerFormFields';

interface PlayerFormDialogProps {
    visible: boolean;
    /** null = registrar un jugador nuevo */
    player: Player | null;
    onHide: () => void;
    onSubmit: (values: PlayerFormValues) => Promise<FormActionResult>;
}

export default function PlayerFormDialog({ visible, player, onHide, onSubmit }: PlayerFormDialogProps) {
    const editing = player !== null;

    const [values, setValues] = useState<PlayerFormValues>(toPlayerFormValues(null));
    const [submitted, setSubmitted] = useState(false);
    const [saving, setSaving] = useState(false);
    const [serverError, setServerError] = useState<string | null>(null);

    useEffect(() => {
        if (!visible) return;
        setValues(toPlayerFormValues(player));
        setSubmitted(false);
        setServerError(null);
    }, [visible, player]);

    const errors = validatePlayerForm(values);
    const visibleErrors = submitted ? errors : {};

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        setSubmitted(true);
        setServerError(null);
        if (Object.keys(errors).length > 0) return;

        setSaving(true);
        const result = await onSubmit(values);
        setSaving(false);

        if (result.ok) onHide();
        // Errores por campo del backend: aquí. El documento repetido (409) lo muestra la página en un Toast.
        else if (result.validation) setServerError(result.error ?? 'Revisa los datos del jugador');
    };

    return (
        <Dialog header={editing ? 'Editar jugador' : 'Registrar jugador'} visible={visible} onHide={onHide} className="w-full md:w-10 lg:w-8 xl:w-6" breakpoints={{ '640px': '95vw' }} modal>
            <form onSubmit={handleSubmit} className="p-fluid" noValidate>
                {serverError && <Message severity="error" text={serverError} className="w-full mb-3" />}

                <PlayerFormFields values={values} errors={visibleErrors} onChange={(patch) => setValues((current) => ({ ...current, ...patch }))} autoFocus />

                {editing && (
                    <div className="field flex align-items-center gap-2">
                        <InputSwitch inputId="player-active" checked={values.active} onChange={(event) => setValues((current) => ({ ...current, active: Boolean(event.value) }))} />
                        <label htmlFor="player-active" className="m-0">
                            {values.active ? 'Activo' : 'Inactivo'}
                        </label>
                    </div>
                )}

                <div className="flex justify-content-end gap-2 mt-2">
                    <Button type="button" label="Cancelar" outlined className="w-auto" onClick={onHide} disabled={saving} />
                    <Button type="submit" label={editing ? 'Guardar cambios' : 'Registrar jugador'} icon="pi pi-check" className="w-auto" loading={saving} />
                </div>
            </form>
        </Dialog>
    );
}
