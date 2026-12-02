'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from 'primereact/button';
import { Message } from 'primereact/message';
import { Tag } from 'primereact/tag';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import PageHeader from '@/components/ui/PageHeader';
import { useAuth } from '@/layout/context/authcontext';
import ProtectedRoute from '@/layout/ProtectedRoute';
import { ApiRequestError } from '@/lib/api';
import { describeError } from '@/lib/api-errors';
import {
    EpaycoValidationReceipt,
    fetchEpaycoReferenceInfo,
    findTicketForEpaycoReturn
} from '@/lib/epayco-checkout';
import { MY_TICKETS_VIEW_ENDPOINTS, TICKETS_VIEW_ENDPOINTS } from '@/lib/ticket-constants';
import {
    formatCurrencyCop,
    TICKET_PAYMENT_STATUS_LABELS,
    TICKET_PAYMENT_STATUS_SEVERITY
} from '@/lib/ticket-form';
import { listMyTickets, listTickets } from '@/lib/tickets-api';
import { formatDateTime } from '@/lib/tournament-labels';
import { Ticket } from '@/types/sports';

export default function EpaycoResponsePage() {
    const { hasPermissionUrl } = useAuth();
    const canViewMine = MY_TICKETS_VIEW_ENDPOINTS.every((endpoint) => hasPermissionUrl(endpoint.url, endpoint.method));
    const requiredEndpoints = canViewMine ? MY_TICKETS_VIEW_ENDPOINTS : TICKETS_VIEW_ENDPOINTS;

    return (
        <ProtectedRoute requiredEndpoints={requiredEndpoints}>
            <Suspense fallback={<LoadingState message="Verificando respuesta de pago…" />}>
                <EpaycoResponseContent />
            </Suspense>
        </ProtectedRoute>
    );
}

function EpaycoResponseContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { hasPermissionUrl } = useAuth();

    const canViewMine = MY_TICKETS_VIEW_ENDPOINTS.every((endpoint) => hasPermissionUrl(endpoint.url, endpoint.method));
    const refPayco = (searchParams.get('ref_payco') ?? searchParams.get('x_ref_payco') ?? '').trim() || null;
    const invoiceParam = (searchParams.get('x_id_invoice') ?? searchParams.get('invoice') ?? '').trim() || null;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [epaycoReceipt, setEpaycoReceipt] = useState<EpaycoValidationReceipt | null>(null);
    const [reloadKey, setReloadKey] = useState(0);

    const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(null);

        const ticketsPromise = canViewMine
            ? listMyTickets({}, controller.signal)
            : listTickets({}, controller.signal);

        const receiptPromise = refPayco
            ? fetchEpaycoReferenceInfo(refPayco, controller.signal)
            : Promise.resolve(null);

        Promise.allSettled([ticketsPromise, receiptPromise])
            .then(([ticketsResult, receiptResult]) => {
                if (controller.signal.aborted) return;

                if (receiptResult.status === 'fulfilled') {
                    setEpaycoReceipt(receiptResult.value);
                } else {
                    setEpaycoReceipt(null);
                }

                if (ticketsResult.status === 'fulfilled') {
                    setTickets(ticketsResult.value);
                } else {
                    const cause = ticketsResult.reason;
                    if (cause instanceof ApiRequestError && cause.status === 404) {
                        setTickets([]);
                    } else {
                        setTickets([]);
                        setError(describeError(cause));
                    }
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, [canViewMine, refPayco, reloadKey]);

    const matchedTicket = findTicketForEpaycoReturn(
        tickets,
        refPayco,
        invoiceParam ?? epaycoReceipt?.invoice ?? null
    );

    const renderStatusBanner = (ticket: Ticket) => {
        if (ticket.paymentStatus === 'APPROVED') {
            return (
                <Message
                    severity="success"
                    text={`¡Pago aprobado y confirmado! Tu boleto ${ticket.code} ya está activo para el partido.`}
                    className="w-full mb-4"
                />
            );
        }
        if (ticket.paymentStatus === 'REJECTED') {
            return (
                <Message
                    severity="error"
                    text={`El pago del boleto ${ticket.code} fue rechazado. El cupo fue liberado y puedes reintentar la compra desde Mis boletos.`}
                    className="w-full mb-4"
                />
            );
        }
        return (
            <Message
                severity="warn"
                text={`El boleto ${ticket.code} sigue en estado Pendiente mientras el servidor procesa la confirmación de ePayco.`}
                className="w-full mb-4"
            />
        );
    };

    return (
        <>
            <PageHeader
                title="Respuesta de pago ePayco"
                subtitle="Consulta el estado real de tu transacción registrado en el sistema."
                breadcrumb={[
                    { label: 'Inicio', href: '/' },
                    { label: 'Boletos', href: '/boletos' },
                    { label: 'Respuesta de pago' }
                ]}
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Button
                            label="Actualizar estado"
                            icon="pi pi-refresh"
                            outlined
                            loading={loading}
                            onClick={refresh}
                        />
                        <Button
                            label="Volver a Mis boletos"
                            icon="pi pi-arrow-left"
                            onClick={() => router.push('/boletos')}
                        />
                    </div>
                }
            />

            <div className="card">
                {loading && <LoadingState message="Consultando estado real de tu boleto en el servidor…" />}

                {!loading && error && (
                    <div className="flex flex-column gap-3">
                        <Message severity="error" text={error} className="w-full" />
                        <div className="flex flex-wrap gap-2">
                            <Button label="Reintentar consulta" icon="pi pi-refresh" outlined onClick={refresh} />
                            <Button label="Volver a Mis boletos" icon="pi pi-ticket" onClick={() => router.push('/boletos')} />
                        </div>
                    </div>
                )}

                {!loading && !error && matchedTicket && (
                    <>
                        {renderStatusBanner(matchedTicket)}

                        <div className="grid">
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-600 text-sm mb-1">Código de boleto</div>
                                <Tag value={matchedTicket.code} severity="info" />
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-600 text-sm mb-1">Estado del pago</div>
                                <Tag
                                    value={TICKET_PAYMENT_STATUS_LABELS[matchedTicket.paymentStatus]}
                                    severity={TICKET_PAYMENT_STATUS_SEVERITY[matchedTicket.paymentStatus]}
                                />
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-600 text-sm mb-1">Valor</div>
                                <div className="text-900 font-semibold">{formatCurrencyCop(matchedTicket.price)}</div>
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-600 text-sm mb-1">Partido y escenario</div>
                                <div className="text-900 font-medium">
                                    {matchedTicket.match.homeTeamName} vs {matchedTicket.match.awayTeamName}
                                </div>
                                <div className="text-600 text-sm">
                                    {matchedTicket.match.venueName} · {formatDateTime(matchedTicket.match.scheduledAt)}
                                </div>
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-600 text-sm mb-1">Localidad</div>
                                <div className="text-900 font-medium">{matchedTicket.location.name}</div>
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-600 text-sm mb-1">Método de pago</div>
                                <div className="text-900 font-medium">
                                    {matchedTicket.paymentMethod
                                        ? `${matchedTicket.paymentMethod.alias} · ${matchedTicket.paymentMethod.paymentMethodName} (${matchedTicket.paymentMethod.reference})`
                                        : 'Emisión administrativa'}
                                </div>
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-600 text-sm mb-1">Referencia ePayco</div>
                                <div className="text-900">{matchedTicket.epaycoRef ?? refPayco ?? 'En espera de confirmación'}</div>
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-600 text-sm mb-1">ID Transacción ePayco</div>
                                <div className="text-900">{matchedTicket.epaycoTransactionId ?? epaycoReceipt?.transactionId ?? '—'}</div>
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-600 text-sm mb-1">Fecha de confirmación</div>
                                <div className="text-900">
                                    {matchedTicket.paidAt ? formatDateTime(matchedTicket.paidAt) : 'Pendiente'}
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {!loading && !error && !matchedTicket && refPayco && (
                    <>
                        <Message
                            severity="info"
                            text={`Recibimos la referencia de ePayco ${refPayco}. Si aún no aparece reflejada en tu boleto, espera unos segundos a que el servidor reciba la confirmación de ePayco y actualiza el estado.`}
                            className="w-full mb-4"
                        />

                        {epaycoReceipt && (
                            <div className="grid mb-3">
                                <div className="col-12 md:col-6 lg:col-4">
                                    <div className="text-600 text-sm mb-1">Referencia ePayco</div>
                                    <div className="text-900 font-medium">{epaycoReceipt.refPayco}</div>
                                </div>
                                <div className="col-12 md:col-6 lg:col-4">
                                    <div className="text-600 text-sm mb-1">Factura / Boleto</div>
                                    <div className="text-900">{epaycoReceipt.invoice ?? '—'}</div>
                                </div>
                                <div className="col-12 md:col-6 lg:col-4">
                                    <div className="text-600 text-sm mb-1">Respuesta reportada por ePayco</div>
                                    <div className="text-900">
                                        {epaycoReceipt.response ?? epaycoReceipt.transactionState ?? 'En verificación'}
                                    </div>
                                </div>
                                {epaycoReceipt.responseReason && (
                                    <div className="col-12 md:col-6 lg:col-4">
                                        <div className="text-600 text-sm mb-1">Motivo</div>
                                        <div className="text-900">{epaycoReceipt.responseReason}</div>
                                    </div>
                                )}
                                {epaycoReceipt.bankName && (
                                    <div className="col-12 md:col-6 lg:col-4">
                                        <div className="text-600 text-sm mb-1">Entidad / Medio</div>
                                        <div className="text-900">{epaycoReceipt.bankName}</div>
                                    </div>
                                )}
                                {epaycoReceipt.amount && (
                                    <div className="col-12 md:col-6 lg:col-4">
                                        <div className="text-600 text-sm mb-1">Valor</div>
                                        <div className="text-900">
                                            {epaycoReceipt.amount} {epaycoReceipt.currency ?? 'COP'}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}

                {!loading && !error && !matchedTicket && !refPayco && (
                    <EmptyState
                        icon="pi-credit-card"
                        title="No se recibió referencia de transacción ePayco."
                        description="Vuelve a Mis boletos para revisar el estado actual de tus compras o iniciar un nuevo pago."
                        action={
                            <Button
                                label="Ir a Mis boletos"
                                icon="pi pi-ticket"
                                onClick={() => router.push('/boletos')}
                            />
                        }
                    />
                )}
            </div>
        </>
    );
}

