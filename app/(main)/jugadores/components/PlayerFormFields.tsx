'use client';

import React from 'react';
import { Calendar } from 'primereact/calendar';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { DOMINANT_FOOT_OPTIONS } from '@/lib/player-labels';
import { MAX_HEIGHT_CM, MIN_HEIGHT_CM, PlayerFormValues } from '@/lib/player-form';
import { DominantFoot } from '@/types/sports';

interface PlayerEmailField {
    value: string;
    error?: string;
    onChange: (value: string) => void;
}

interface PlayerFormFieldsProps {
    values: PlayerFormValues;
    /** Errores ya filtrados: solo los que deben mostrarse */
    errors: Partial<Record<keyof PlayerFormValues, string>>;
    onChange: (patch: Partial<PlayerFormValues>) => void;
    disabled?: boolean;
    autoFocus?: boolean;
    /** Si se envía, se muestra el campo de correo (perfil propio) */
    email?: PlayerEmailField;
    /** Bloquea solo el documento (viene del perfil de aficionado) */
    documentDisabled?: boolean;
    /** Ayuda bajo el campo de documento */
    documentHint?: string | null;
}

const NOT_APPLICABLE = { label: 'No aplica', value: null };

export default function PlayerFormFields({ values, errors, onChange, disabled, autoFocus, email, documentDisabled, documentHint }: PlayerFormFieldsProps) {
    const invalidClass = (field: keyof PlayerFormValues) => (errors[field] ? 'p-invalid' : undefined);
    const setText = (field: 'fullName' | 'documentNumber' | 'nationality' | 'position') => (event: React.ChangeEvent<HTMLInputElement>) => onChange({ [field]: event.target.value });

    return (
        <div className="formgrid grid">
            <div className="field col-12 md:col-6">
                <label htmlFor="player-name">Nombre completo</label>
                <InputText id="player-name" value={values.fullName} onChange={setText('fullName')} className={invalidClass('fullName')} disabled={disabled} autoFocus={autoFocus} />
                {errors.fullName && <small className="p-error">{errors.fullName}</small>}
            </div>
            <div className="field col-12 md:col-6">
                <label htmlFor="player-document">Documento</label>
                <InputText id="player-document" value={values.documentNumber} onChange={setText('documentNumber')} className={invalidClass('documentNumber')} placeholder="Ej. 1.053.245.678" disabled={disabled || documentDisabled} />
                {documentHint && <small className="block text-color-secondary">{documentHint}</small>}
                {errors.documentNumber && <small className="p-error">{errors.documentNumber}</small>}
            </div>
            {email && (
                <div className="field col-12">
                    <label htmlFor="player-email">Correo electrónico (opcional)</label>
                    <InputText id="player-email" type="email" value={email.value} onChange={(event) => email.onChange(event.target.value)} className={email.error ? 'p-invalid' : undefined} disabled={disabled} />
                    {email.error && <small className="p-error">{email.error}</small>}
                </div>
            )}
            <div className="field col-12 md:col-6">
                <label htmlFor="player-birth">Fecha de nacimiento</label>
                <Calendar
                    inputId="player-birth"
                    value={values.birthDate}
                    onChange={(event) => onChange({ birthDate: event.value instanceof Date ? event.value : null })}
                    dateFormat="dd/mm/yy"
                    placeholder="dd/mm/aaaa"
                    maxDate={new Date()}
                    showIcon
                    className={invalidClass('birthDate')}
                    disabled={disabled}
                />
                {errors.birthDate && <small className="p-error">{errors.birthDate}</small>}
            </div>
            <div className="field col-12 md:col-6">
                <label htmlFor="player-nationality">Nacionalidad</label>
                <InputText id="player-nationality" value={values.nationality} onChange={setText('nationality')} className={invalidClass('nationality')} disabled={disabled} />
                {errors.nationality && <small className="p-error">{errors.nationality}</small>}
            </div>
            <div className="field col-12 md:col-4">
                <label htmlFor="player-position">Posición</label>
                <InputText id="player-position" value={values.position} onChange={setText('position')} className={invalidClass('position')} placeholder="Ej. DEL, MC, POR" disabled={disabled} />
                {errors.position && <small className="p-error">{errors.position}</small>}
            </div>
            <div className="field col-12 md:col-4">
                <label htmlFor="player-height">Altura</label>
                <InputNumber
                    inputId="player-height"
                    value={values.heightCm}
                    onValueChange={(event) => onChange({ heightCm: event.value ?? null })}
                    min={MIN_HEIGHT_CM}
                    max={MAX_HEIGHT_CM}
                    suffix=" cm"
                    className={invalidClass('heightCm')}
                    disabled={disabled}
                />
                {errors.heightCm && <small className="p-error">{errors.heightCm}</small>}
            </div>
            <div className="field col-12 md:col-4">
                <label htmlFor="player-foot">Pie dominante</label>
                <Dropdown
                    inputId="player-foot"
                    value={values.dominantFoot}
                    options={[NOT_APPLICABLE, ...DOMINANT_FOOT_OPTIONS]}
                    onChange={(event) => onChange({ dominantFoot: (event.value as DominantFoot | null) ?? null })}
                    disabled={disabled}
                />
            </div>
        </div>
    );
}
