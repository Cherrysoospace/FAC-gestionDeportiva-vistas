'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';
import { Message } from 'primereact/message';
import { Skeleton } from 'primereact/skeleton';
import { describeError } from '@/lib/api-errors';
import { FormActionResult } from '@/lib/form-action';
import { canPurchaseTicketForMatch, createEmptyTicketForm, TicketFormValues, validateTicketForm } from '@/lib/ticket-form';
import { getMatchTicketAvailability } from '@/lib/tickets-api';
import { formatDateTime } from '@/lib/tournament-labels';
import { Fan, FanPaymentMethod, Match, MatchTicketAvailability, Ticket } from '@/types/sports';

interface TicketPurchaseDialogProps {
    visible: boolean;
    mode: 'mine' | 'admin';
    initialMatchId: number | null;
    initialLocationId: number | null;
    retryingTicket: Ticket | null;
    matches: Match[];
    fans: Fan[];
    myPaymentMethods: FanPaymentMethod[];
    loadingMyPaymentMethods: boolean;
    myPaymentMethodsError: string | null;
    canLoadMyPaymentMethods: boolean;
    canLoadAvailability: boolean;
    onHide: () => void;
    onNavigatePaymentMethods: () => void;
    onSubmit: (values: TicketFormValues) => Promise<FormActionResult>;
}

export default function TicketPurchaseDialog({
    visible,
    mode,
    initialMatchId,
    initialLocationId,
    retryingTicket,
    matches,
    fans,
    myPaymentMethods,
    loadingMyPaymentMethods,
    myPaymentMethodsError,
    canLoadMyPaymentMethods,
    canLoadAvailability,
    onHide,
    onNavigatePaymentMethods,
    onSubmit
}: TicketPurchaseDialogProps) {
    const requireFan = mode === 'admin';

    const [values, setValues] = useState<TicketFormValues>(createEmptyTicketForm());
    const [availability, setAvailability] = useState<MatchTicketAvailability | null>(null);
    const [loadingAvailability, setLoadingAvailability] = useState(false);
    const [availabilityError, setAvailabilityError] = useState<string | null>(null);
    const [submitted, setSubmitted] = useState(false);
    const [saving, setSaving] = useState(false);
    const [serverError, setServerError] = useState<string | null>(null);

    const purchasableMatches = useMemo(() => matches.filter((match) => canPurchaseTicketForMatch(match.status)), [matches]);

    useEffect(() => {
        if (!visible) return;
        if (mode === 'mine' && retryingTicket) {
            const preferredMethodId =
                retryingTicket.paymentMethod && myPaymentMethods.some((item) => item.id === retryingTicket.paymentMethod?.id)
                    ? retryingTicket.paymentMethod.id
                    : myPaymentMethods[0]?.id ?? null;
            setValues(
                createEmptyTicketForm(
                    retryingTicket.match.id,
                    retryingTicket.location.id,
                    preferredMethodId,
                    retryingTicket.price
                )
            );
        } else {
            const defaultMatchId = initialMatchId ?? purchasableMatches[0]?.id ?? null;
            const defaultPaymentMethodId = mode === 'mine' ? myPaymentMethods[0]?.id ?? null : null;
            setValues(createEmptyTicketForm(defaultMatchId, initialLocationId, defaultPaymentMethodId, null));
        }
        setAvailability(null);
        setAvailabilityError(null);
        setSubmitted(false);
        setServerError(null);
    }, [visible, mode, initialMatchId, initialLocationId, retryingTicket, purchasableMatches, myPaymentMethods]);

    useEffect(() => {
        if (!visible || !canLoadAvailability || values.matchId === null) {
            setAvailability(null);
            setLoadingAvailability(false);
            return;
        }
        const controller = new AbortController();
        setLoadingAvailability(true);
        setAvailabilityError(null);

        getMatchTicketAvailability(values.matchId, controller.signal)
            .then(setAvailability)
            .catch((cause) => {
                if (!controller.signal.aborted) {
                    setAvailability(null);
                    setAvailabilityError(describeError(cause));
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoadingAvailability(false);
            });

        return () => controller.abort();
    }, [visible, canLoadAvailability, values.matchId]);

    const matchOptions = useMemo(
        () =>
            purchasableMatches.map((match) => ({
                label: `${match.homeTeam.name} vs ${match.awayTeam.name} · ${match.venue.name} · ${formatDateTime(match.scheduledAt)}`,
                value: match.id
            })),
        [purchasableMatches]
    );

    const fanOptions = useMemo(
        () =>
            fans.map((fan) => ({
                label: `${fan.fullName} · ${fan.documentNumber}`,
                value: fan.id
            })),
        [fans]
    );

    const paymentMethodOptions = useMemo(
        () =>
            myPaymentMethods.map((method) => ({
                label: `${method.alias} · ${method.paymentMethod.name} (${method.reference})`,
                value: method.id
            })),
        [myPaymentMethods]
    );

    const locationOptions = useMemo(() => {
        if (!availability) return [];
        return availability.locations.map((loc) => ({
            label: !loc.active
                ? `${loc.locationName} (Inactiva)`
                : loc.soldOut || loc.available <= 0
                  ? `${loc.locationName} (Agotada · 0/${loc.capacity})`
                  : `${loc.locationName} (${loc.available} cupos disponibles de ${loc.capacity})`,
            value: loc.locationId,
            disabled: !loc.active || loc.soldOut || loc.available <= 0
        }));
    }, [availability]);

    const errors = validateTicketForm(values, requireFan, availability);
    const fieldError = (field: keyof TicketFormValues) => (submitted ? errors[field] : undefined);
    const invalidClass = (field: keyof TicketFormValues) => (fieldError(field) ? 'p-invalid' : undefined);

    const handleMatchChange = (nextMatchId: number | null) => {
        setValues((current) => ({ ...current, matchId: nextMatchId, locationId: null }));
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        setSubmitted(true);
        setServerError(null);
        if (Object.keys(errors).length > 0) return;

        setSaving(true);
        const result = await onSubmit(values);
        setSaving(false);

        if (result.ok) onHide();
        else setServerError(result.error ?? 'No se pudo emitir el boleto');
    };

    const isRetryingOwnTicket = mode === 'mine' && retryingTicket !== null;
    const missingOwnPaymentMethods =
        mode === 'mine' &&
        canLoadMyPaymentMethods &&
        !loadingMyPaymentMethods &&
        !myPaymentMethodsError &&
        myPaymentMethods.length === 0;

    return (
        <Dialog
            header={
                mode === 'admin'
                    ? 'Emitir boleto administrativo'
                    : isRetryingOwnTicket
                      ? 'Reintentar pago de boleto con ePayco'
                      : 'Comprar boleto con ePayco'
            }
            visible={visible}
            onHide={onHide}
            className="w-full md:w-8 lg:w-6 xl:w-5"
            breakpoints={{ '640px': '95vw' }}
            modal
        >
            <form onSubmit={handleSubmit} className="p-fluid" noValidate>
                {serverError && <Message severity="error" text={serverError} className="w-full mb-3" />}

                {isRetryingOwnTicket && retryingTicket && (
                    <Message
                        severity="info"
                        text={`Reintentando el pago del boleto rechazado ${retryingTicket.code} para ${retryingTicket.match.homeTeamName} vs ${retryingTicket.match.awayTeamName}.`}
                        className="w-full mb-3"
                    />
                )}

                {!canLoadAvailability && (
                    <Message
                        severity="warn"
                        text="No tienes permiso para consultar /tickets/availability; no es posible listar las localidades disponibles del partido."
                        className="w-full mb-3"
                    />
                )}

                {mode === 'mine' && !canLoadMyPaymentMethods && (
                    <Message
                        severity="warn"
                        text="No tienes permiso para consultar /me/payment-methods; no es posible seleccionar un método de pago para ePayco."
                        className="w-full mb-3"
                    />
                )}

                {mode === 'mine' && myPaymentMethodsError && (
                    <Message severity="error" text={myPaymentMethodsError} className="w-full mb-3" />
                )}

                {missingOwnPaymentMethods && (
                    <div className="mb-3">
                        <Message
                            severity="warn"
                            text="No tienes métodos de pago activos registrados. Registra o activa uno antes de pagar tu boleto."
                            className="w-full mb-2"
                        />
                        <Button
                            type="button"
                            label="Ir a Métodos de pago"
                            icon="pi pi-credit-card"
                            outlined
                            size="small"
                            className="w-auto"
                            onClick={onNavigatePaymentMethods}
                        />
                    </div>
                )}

                {requireFan && (
                    <div className="field">
                        <label htmlFor="ticket-fan">Aficionado</label>
                        <Dropdown
                            inputId="ticket-fan"
                            value={values.fanId}
                            options={fanOptions}
                            onChange={(event) => setValues((current) => ({ ...current, fanId: (event.value as number | null) ?? null }))}
                            placeholder="Selecciona un aficionado activo"
                            emptyMessage="No hay aficionados activos disponibles"
                            filter={fanOptions.length > 6}
                            className={invalidClass('fanId')}
                        />
                        {fieldError('fanId') && <small className="p-error">{fieldError('fanId')}</small>}
                    </div>
                )}

                <div className="field">
                    <label htmlFor="ticket-match">Partido programado</label>
                    <Dropdown
                        inputId="ticket-match"
                        value={values.matchId}
                        options={matchOptions}
                        onChange={(event) => handleMatchChange((event.value as number | null) ?? null)}
                        placeholder="Selecciona un partido"
                        emptyMessage="No hay partidos programados disponibles"
                        filter={matchOptions.length > 6}
                        disabled={isRetryingOwnTicket}
                        className={invalidClass('matchId')}
                    />
                    {fieldError('matchId') && <small className="p-error">{fieldError('matchId')}</small>}
                </div>

                {availabilityError && <Message severity="error" text={availabilityError} className="w-full mb-3" />}

                {availability && (
                    <Message
                        severity="info"
                        text={`Escenario: ${availability.venueName} · Cupos totales disponibles: ${availability.totalAvailable} de ${availability.totalCapacity}`}
                        className="w-full mb-3"
                    />
                )}

                <div className="field">
                    <label htmlFor="ticket-location">Localidad del escenario</label>
                    {loadingAvailability ? (
                        <Skeleton height="2.75rem" />
                    ) : (
                        <Dropdown
                            inputId="ticket-location"
                            value={values.locationId}
                            options={locationOptions}
                            optionDisabled="disabled"
                            onChange={(event) => setValues((current) => ({ ...current, locationId: (event.value as number | null) ?? null }))}
                            placeholder={values.matchId ? 'Selecciona una localidad con cupos' : 'Primero selecciona un partido'}
                            emptyMessage="El escenario no tiene localidades activas"
                            disabled={!canLoadAvailability || values.matchId === null}
                            className={invalidClass('locationId')}
                        />
                    )}
                    {fieldError('locationId') && <small className="p-error">{fieldError('locationId')}</small>}
                </div>

                {mode === 'mine' && (
                    <div className="field">
                        <label htmlFor="ticket-payment-method">Método de pago</label>
                        {loadingMyPaymentMethods ? (
                            <Skeleton height="2.75rem" />
                        ) : (
                            <Dropdown
                                inputId="ticket-payment-method"
                                value={values.fanPaymentMethodId}
                                options={paymentMethodOptions}
                                onChange={(event) =>
                                    setValues((current) => ({
                                        ...current,
                                        fanPaymentMethodId: (event.value as number | null) ?? null
                                    }))
                                }
                                placeholder="Selecciona un método de pago activo"
                                emptyMessage="No tienes métodos de pago activos"
                                disabled={!canLoadMyPaymentMethods || myPaymentMethods.length === 0}
                                className={invalidClass('fanPaymentMethodId')}
                            />
                        )}
                        {fieldError('fanPaymentMethodId') && <small className="p-error">{fieldError('fanPaymentMethodId')}</small>}
                    </div>
                )}

                <div className="field">
                    <label htmlFor="ticket-price">
                        {mode === 'mine' ? 'Valor del boleto (COP)' : 'Precio del boleto (opcional, COP)'}
                    </label>
                    <InputNumber
                        inputId="ticket-price"
                        value={values.price}
                        onValueChange={(event) => setValues((current) => ({ ...current, price: event.value ?? null }))}
                        mode="currency"
                        currency="COP"
                        locale="es-CO"
                        min={mode === 'mine' ? 1 : 0}
                        max={99999999.99}
                        maxFractionDigits={2}
                        placeholder={mode === 'mine' ? 'Ej. 50000' : '0 (cortesía si se deja vacío)'}
                        className={invalidClass('price')}
                    />
                    {fieldError('price') ? (
                        <small className="p-error">{fieldError('price')}</small>
                    ) : (
                        <small className="text-600">
                            {mode === 'mine'
                                ? 'Se procesará mediante pago electrónico seguro en ePayco. Máximo 1 boleto activo por aficionado y partido.'
                                : 'Recuerda: según el modelo del torneo se emite máximo 1 boleto por aficionado y partido.'}
                        </small>
                    )}
                </div>

                <div className="flex justify-content-end gap-2 mt-3">
                    <Button type="button" label="Cancelar" outlined className="w-auto" onClick={onHide} disabled={saving} />
                    <Button
                        type="submit"
                        label={
                            mode === 'admin'
                                ? 'Emitir boleto'
                                : isRetryingOwnTicket
                                  ? 'Reintentar pago con ePayco'
                                  : 'Pagar con ePayco'
                        }
                        icon={mode === 'admin' ? 'pi pi-check' : 'pi pi-credit-card'}
                        className="w-auto"
                        loading={saving}
                        disabled={
                            !canLoadAvailability ||
                            purchasableMatches.length === 0 ||
                            (mode === 'mine' &&
                                (!canLoadMyPaymentMethods || loadingMyPaymentMethods || myPaymentMethods.length === 0))
                        }
                    />
                </div>
            </form>
        </Dialog>
    );
}

