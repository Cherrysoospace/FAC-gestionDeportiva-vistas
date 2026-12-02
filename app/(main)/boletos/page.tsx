'use client';

import { ReactNode, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from 'primereact/button';
import { Column } from 'primereact/column';
import { confirmDialog, ConfirmDialog } from 'primereact/confirmdialog';
import { DataTable } from 'primereact/datatable';
import { Dropdown } from 'primereact/dropdown';
import { Message } from 'primereact/message';
import { Skeleton } from 'primereact/skeleton';
import { Tag } from 'primereact/tag';
import { Toast } from 'primereact/toast';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import PageHeader from '@/components/ui/PageHeader';
import SearchInput from '@/components/ui/SearchInput';
import { useAuth } from '@/layout/context/authcontext';
import ProtectedRoute from '@/layout/ProtectedRoute';
import { epaycoCheckoutLauncher, findTicketForEpaycoReturn } from '@/lib/epayco-checkout';
import { FANS_VIEW_ENDPOINTS, MY_FAN_VIEW_ENDPOINTS } from '@/lib/fan-constants';
import { FormActionResult } from '@/lib/form-action';
import { MATCHES_VIEW_ENDPOINTS } from '@/lib/match-constants';
import { MATCH_STATUS_LABELS, MATCH_STATUS_SEVERITY } from '@/lib/match-labels';
import { MY_PAYMENT_METHODS_VIEW_ENDPOINTS } from '@/lib/payment-method-constants';
import {
    MY_TICKET_DELETE_ENDPOINT,
    MY_TICKET_PURCHASE_ENDPOINT,
    MY_TICKETS_VIEW_ENDPOINTS,
    TICKET_AVAILABILITY_ENDPOINT,
    TICKET_CREATE_ENDPOINT,
    TICKET_DELETE_ENDPOINT,
    TICKETS_VIEW_ENDPOINTS
} from '@/lib/ticket-constants';
import {
    canCancelTicket,
    canPurchaseTicketForMatch,
    canRetryTicketPayment,
    formatCurrencyCop,
    TICKET_PAYMENT_STATUS_LABELS,
    TICKET_PAYMENT_STATUS_OPTIONS,
    TICKET_PAYMENT_STATUS_SEVERITY,
    TicketFormValues,
    toCreateTicketPayload,
    toPurchaseTicketPayload
} from '@/lib/ticket-form';
import { TOURNAMENTS_VIEW_ENDPOINTS } from '@/lib/tournament-constants';
import { formatDateTime } from '@/lib/tournament-labels';
import { ActionResult } from '@/types/action';
import { EndpointRequirement } from '@/types/security';
import { Ticket, TicketPaymentStatus, TicketPurchaseResponse } from '@/types/sports';
import TicketAvailabilityPanel from './components/TicketAvailabilityPanel';
import TicketPurchaseDialog from './components/TicketPurchaseDialog';
import { useTickets } from './hooks/useTickets';

const SEARCH_DEBOUNCE_MS = 400;
const SKELETON_ROWS = Array.from({ length: 4 }, (_, index) => ({ id: -(index + 1) } as Ticket));

type PurchaseDialogState = {
    visible: boolean;
    mode: 'mine' | 'admin';
    matchId: number | null;
    locationId: number | null;
    retryingTicket: Ticket | null;
};

export default function TicketsPage() {
    const { hasPermissionUrl } = useAuth();
    const canViewMine = MY_TICKETS_VIEW_ENDPOINTS.every((endpoint) => hasPermissionUrl(endpoint.url, endpoint.method));
    const requiredEndpoints = canViewMine ? MY_TICKETS_VIEW_ENDPOINTS : TICKETS_VIEW_ENDPOINTS;

    return (
        <ProtectedRoute requiredEndpoints={requiredEndpoints}>
            <Suspense fallback={<LoadingState message="Cargando boletos…" />}>
                <TicketsContent />
            </Suspense>
        </ProtectedRoute>
    );
}

function TicketsContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const toast = useRef<Toast>(null);
    const { hasPermissionUrl } = useAuth();

    const returnedRefPayco = searchParams.get('ref_payco') ?? searchParams.get('x_ref_payco');
    const returnedInvoice = searchParams.get('x_id_invoice') ?? searchParams.get('invoice');

    const can = (...endpoints: EndpointRequirement[]) => endpoints.every((endpoint) => hasPermissionUrl(endpoint.url, endpoint.method));

    const canViewAdmin = can(...TICKETS_VIEW_ENDPOINTS);
    const canCreateAdmin = can(TICKET_CREATE_ENDPOINT);
    const canDeleteAdmin = can(TICKET_DELETE_ENDPOINT);

    const canViewMine = can(...MY_TICKETS_VIEW_ENDPOINTS);
    const canPurchaseMine = can(MY_TICKET_PURCHASE_ENDPOINT);
    const canDeleteMine = can(MY_TICKET_DELETE_ENDPOINT);
    const canLoadMyPaymentMethods = can(...MY_PAYMENT_METHODS_VIEW_ENDPOINTS);

    const canLoadAvailability = can(TICKET_AVAILABILITY_ENDPOINT);
    const canLoadMatches = can(...MATCHES_VIEW_ENDPOINTS);
    const canLoadTournaments = can(...TOURNAMENTS_VIEW_ENDPOINTS);
    const canLoadFans = can(...FANS_VIEW_ENDPOINTS);
    const canViewMyFan = can(...MY_FAN_VIEW_ENDPOINTS);

    const [availabilityMatchId, setAvailabilityMatchId] = useState<number | null>(null);

    const [myTournamentId, setMyTournamentId] = useState<number | null>(null);
    const [myMatchId, setMyMatchId] = useState<number | null>(null);
    const [myPaymentStatus, setMyPaymentStatus] = useState<TicketPaymentStatus | null>(null);

    const [adminCodeText, setAdminCodeText] = useState('');
    const [adminCode, setAdminCode] = useState('');
    const [adminTournamentId, setAdminTournamentId] = useState<number | null>(null);
    const [adminMatchId, setAdminMatchId] = useState<number | null>(null);
    const [adminFanId, setAdminFanId] = useState<number | null>(null);
    const [adminPaymentStatus, setAdminPaymentStatus] = useState<TicketPaymentStatus | null>(null);

    const [dialog, setDialog] = useState<PurchaseDialogState>({
        visible: false,
        mode: 'mine',
        matchId: null,
        locationId: null,
        retryingTicket: null
    });
    const [pendingCheckout, setPendingCheckout] = useState<TicketPurchaseResponse | null>(null);
    const [openingCheckout, setOpeningCheckout] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setAdminCode(adminCodeText), SEARCH_DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [adminCodeText]);

    const {
        myTickets,
        loadingMine,
        mineError,
        profileMissing,
        adminTickets,
        loadingAdmin,
        adminError,
        availability,
        loadingAvailability,
        availabilityError,
        myPaymentMethods,
        loadingMyPaymentMethods,
        myPaymentMethodsError,
        matches,
        tournaments,
        fans,
        reload,
        purchaseMine,
        createAdmin,
        removeMine,
        removeAdmin
    } = useTickets({
        canViewAdmin,
        canViewMine,
        canLoadAvailability,
        canLoadMatches,
        canLoadTournaments,
        canLoadFans: canLoadFans && (canViewAdmin || canCreateAdmin),
        canLoadMyPaymentMethods: canLoadMyPaymentMethods && canPurchaseMine,
        availabilityMatchId,
        adminFilters: {
            matchId: adminMatchId,
            fanId: adminFanId,
            tournamentId: adminTournamentId,
            code: adminCode,
            paymentStatus: adminPaymentStatus
        },
        myFilters: {
            matchId: myMatchId,
            tournamentId: myTournamentId,
            paymentStatus: myPaymentStatus
        }
    });

    useEffect(() => {
        if (availabilityMatchId !== null || matches.length === 0) return;
        const firstScheduled = matches.find((match) => canPurchaseTicketForMatch(match.status)) ?? matches[0];
        if (firstScheduled) setAvailabilityMatchId(firstScheduled.id);
    }, [availabilityMatchId, matches]);

    useEffect(() => {
        if (!pendingCheckout) return;
        const currentTicket = myTickets.find(
            (ticket) => ticket.id === pendingCheckout.id || ticket.code === pendingCheckout.code
        );
        if (currentTicket && currentTicket.paymentStatus !== 'PENDING') {
            setPendingCheckout(null);
        }
    }, [myTickets, pendingCheckout]);

    const notify = (result: ActionResult, successText: string, errorSummary = 'No se pudo completar') =>
        toast.current?.show(result.ok ? { severity: 'success', summary: 'Listo', detail: successText, life: 3000 } : { severity: 'error', summary: errorSummary, detail: result.error, life: 6000 });

    const tournamentOptions = useMemo(
        () => tournaments.map((tournament) => ({ label: tournament.name, value: tournament.id })),
        [tournaments]
    );

    const matchOptions = useMemo(
        () =>
            matches.map((match) => ({
                label: `${match.homeTeam.name} vs ${match.awayTeam.name} · ${formatDateTime(match.scheduledAt)}`,
                value: match.id
            })),
        [matches]
    );

    const fanOptions = useMemo(
        () => fans.map((fan) => ({ label: `${fan.fullName} (${fan.documentNumber})`, value: fan.id })),
        [fans]
    );

    const openPurchaseDialog = (
        mode: 'mine' | 'admin',
        matchId: number | null = availabilityMatchId,
        locationId: number | null = null,
        retryingTicket: Ticket | null = null
    ) => {
        setDialog({ visible: true, mode, matchId, locationId, retryingTicket });
    };

    const openEpaycoModal = async (ticketPurchase: TicketPurchaseResponse) => {
        setOpeningCheckout(true);
        try {
            await epaycoCheckoutLauncher.open(ticketPurchase.epaycoCheckout);
        } catch (cause) {
            const detail =
                cause instanceof Error && cause.message
                    ? cause.message
                    : 'No se pudo abrir la pasarela de ePayco.';
            toast.current?.show({
                severity: 'error',
                summary: 'No se pudo abrir ePayco',
                detail,
                life: 6000
            });
        } finally {
            setOpeningCheckout(false);
        }
    };

    const handleDialogSubmit = async (values: TicketFormValues): Promise<FormActionResult> => {
        if (dialog.mode === 'admin') {
            const result = await createAdmin(toCreateTicketPayload(values));
            if (result.ok) {
                notify(result, 'Boleto emitido correctamente.');
            }
            return result;
        }

        const result = await purchaseMine(toPurchaseTicketPayload(values));
        if (result.ok && result.ticket) {
            setPendingCheckout(result.ticket);
            toast.current?.show({
                severity: 'info',
                summary: 'Boleto reservado',
                detail: `Boleto ${result.ticket.code} en estado Pendiente. Abriendo pasarela ePayco…`,
                life: 4500
            });
            void openEpaycoModal(result.ticket);
        }
        return result;
    };

    const confirmRemove = (ticket: Ticket, mode: 'mine' | 'admin') => {
        confirmDialog({
            header: mode === 'mine' ? 'Anular boleto' : 'Eliminar boleto',
            message: `¿${mode === 'mine' ? 'Anular' : 'Eliminar'} el boleto ${ticket.code} para ${ticket.match.homeTeamName} vs ${ticket.match.awayTeamName}? Se liberará el cupo en ${ticket.location.name}.`,
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: mode === 'mine' ? 'Anular boleto' : 'Eliminar',
            rejectLabel: 'Volver',
            acceptClassName: 'p-button-danger',
            accept: async () => {
                const result = mode === 'mine' ? await removeMine(ticket.id) : await removeAdmin(ticket.id);
                notify(result, `Boleto ${ticket.code} eliminado.`, 'No se pudo eliminar el boleto');
            }
        });
    };

    const mineCell = (render: (ticket: Ticket) => ReactNode, width = '6rem') =>
        function MineCell(ticket: Ticket) {
            return loadingMine ? <Skeleton width={width} /> : render(ticket);
        };

    const adminCell = (render: (ticket: Ticket) => ReactNode, width = '6rem') =>
        function AdminCell(ticket: Ticket) {
            return loadingAdmin ? <Skeleton width={width} /> : render(ticket);
        };

    const renderMatchCell = (ticket: Ticket) => (
        <div className="flex flex-column">
            <span className="font-medium text-900">
                {ticket.match.homeTeamName} vs {ticket.match.awayTeamName}
            </span>
            <span className="text-600 text-sm">
                {ticket.match.venueName} · {formatDateTime(ticket.match.scheduledAt)}
            </span>
        </div>
    );

    const renderStatusCell = (ticket: Ticket) => (
        <Tag value={MATCH_STATUS_LABELS[ticket.match.status]} severity={MATCH_STATUS_SEVERITY[ticket.match.status]} />
    );

    const renderPaymentStatusCell = (ticket: Ticket) => (
        <div className="flex flex-column align-items-start gap-1">
            <Tag
                value={TICKET_PAYMENT_STATUS_LABELS[ticket.paymentStatus]}
                severity={TICKET_PAYMENT_STATUS_SEVERITY[ticket.paymentStatus]}
            />
            {ticket.paidAt && <span className="text-600 text-xs">Pagado: {formatDateTime(ticket.paidAt)}</span>}
        </div>
    );

    const renderPaymentDetailsCell = (ticket: Ticket) => (
        <div className="flex flex-column">
            {ticket.paymentMethod ? (
                <>
                    <span className="font-medium text-900">{ticket.paymentMethod.alias}</span>
                    <span className="text-600 text-sm">
                        {ticket.paymentMethod.paymentMethodName} ({ticket.paymentMethod.reference})
                    </span>
                </>
            ) : (
                <span className="text-600 text-sm">Emisión administrativa</span>
            )}
            {ticket.epaycoRef && <span className="text-600 text-xs">Ref. ePayco: {ticket.epaycoRef}</span>}
            {ticket.epaycoTransactionId && <span className="text-600 text-xs">Tx: {ticket.epaycoTransactionId}</span>}
        </div>
    );

    const matchedReturnedTicket = useMemo(
        () => findTicketForEpaycoReturn(myTickets.length > 0 ? myTickets : adminTickets, returnedRefPayco, returnedInvoice),
        [myTickets, adminTickets, returnedRefPayco, returnedInvoice]
    );

    const quickBuyMode: 'mine' | 'admin' = canViewMine && canPurchaseMine && !profileMissing ? 'mine' : 'admin';
    const canQuickBuy = (canViewMine && canPurchaseMine && !profileMissing) || canCreateAdmin;

    return (
        <>
            <Toast ref={toast} />
            <ConfirmDialog />
            <PageHeader
                title="Boletos y localidades"
                subtitle="Consulta la disponibilidad en vivo por localidad y gestiona la compra o emisión de boletos."
                breadcrumb={[{ label: 'Inicio', href: '/' }, { label: 'Boletos' }]}
                actions={
                    <div className="flex flex-wrap gap-2">
                        {canViewMine && canPurchaseMine && !profileMissing && (
                            <Button label="Comprar boleto" icon="pi pi-ticket" onClick={() => openPurchaseDialog('mine')} />
                        )}
                        {canViewAdmin && canCreateAdmin && (
                            <Button
                                label="Emitir boleto"
                                icon="pi pi-plus"
                                outlined={canViewMine && canPurchaseMine && !profileMissing}
                                onClick={() => openPurchaseDialog('admin')}
                            />
                        )}
                    </div>
                }
            />

            {returnedRefPayco && (
                <div className="card mb-4 border-1 border-primary-200">
                    <div className="flex flex-column md:flex-row md:align-items-center justify-content-between gap-3">
                        <div className="flex flex-column gap-1">
                            <div className="flex flex-wrap align-items-center gap-2">
                                <i className="pi pi-credit-card text-primary" aria-hidden="true" />
                                <span className="font-semibold text-900">Retorno de pasarela ePayco</span>
                                <Tag value={`Ref: ${returnedRefPayco}`} severity="info" />
                                {matchedReturnedTicket && (
                                    <Tag
                                        value={TICKET_PAYMENT_STATUS_LABELS[matchedReturnedTicket.paymentStatus]}
                                        severity={TICKET_PAYMENT_STATUS_SEVERITY[matchedReturnedTicket.paymentStatus]}
                                    />
                                )}
                            </div>
                            <span className="text-600 text-sm">
                                {matchedReturnedTicket
                                    ? `Boleto ${matchedReturnedTicket.code} (${matchedReturnedTicket.match.homeTeamName} vs ${matchedReturnedTicket.match.awayTeamName}).`
                                    : 'Si el webhook de confirmación aún está en proceso, actualiza el estado en unos segundos.'}
                            </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                label="Ver detalle de respuesta"
                                icon="pi pi-external-link"
                                size="small"
                                onClick={() =>
                                    router.push(`/boletos/respuesta?ref_payco=${encodeURIComponent(returnedRefPayco)}`)
                                }
                            />
                            <Button label="Actualizar estado" icon="pi pi-refresh" outlined size="small" onClick={reload} />
                            <Button
                                label="Ocultar"
                                icon="pi pi-times"
                                text
                                size="small"
                                onClick={() => router.replace('/boletos')}
                            />
                        </div>
                    </div>
                </div>
            )}

            {pendingCheckout && (
                <div className="card mb-4 border-1 border-yellow-300">
                    <div className="flex flex-column md:flex-row md:align-items-center justify-content-between gap-3">
                        <div className="flex flex-column gap-1">
                            <div className="flex flex-wrap align-items-center gap-2">
                                <Tag value="Pago pendiente" severity="warning" />
                                <span className="font-semibold text-900">Boleto {pendingCheckout.code}</span>
                                <span className="text-600 text-sm">· {formatCurrencyCop(pendingCheckout.price)}</span>
                            </div>
                            <span className="text-600 text-sm">
                                {pendingCheckout.match.homeTeamName} vs {pendingCheckout.match.awayTeamName} ·{' '}
                                {pendingCheckout.location.name}
                                {pendingCheckout.paymentMethod ? ` · ${pendingCheckout.paymentMethod.alias}` : ''}
                            </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                label="Abrir pasarela ePayco"
                                icon="pi pi-credit-card"
                                size="small"
                                loading={openingCheckout}
                                onClick={() => void openEpaycoModal(pendingCheckout)}
                            />
                            <Button label="Actualizar estado" icon="pi pi-refresh" outlined size="small" onClick={reload} />
                            <Button
                                icon="pi pi-times"
                                text
                                rounded
                                size="small"
                                aria-label="Cerrar aviso de pago pendiente"
                                onClick={() => setPendingCheckout(null)}
                            />
                        </div>
                    </div>
                </div>
            )}

            {canLoadAvailability && (
                <TicketAvailabilityPanel
                    matches={matches}
                    selectedMatchId={availabilityMatchId}
                    availability={availability}
                    loading={loadingAvailability}
                    error={availabilityError}
                    canLoadMatches={canLoadMatches}
                    canBuy={canQuickBuy}
                    buyLabel={quickBuyMode === 'mine' ? 'Comprar aquí' : 'Emitir aquí'}
                    onSelectMatch={setAvailabilityMatchId}
                    onRefresh={reload}
                    onSelectLocation={(matchId, locationId) => openPurchaseDialog(quickBuyMode, matchId, locationId)}
                />
            )}

            {canViewMine && (
                <div className="card mb-4">
                    <div className="flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                        <h5 className="m-0">Mis boletos {!loadingMine && !profileMissing && <span className="text-600 font-normal">({myTickets.length})</span>}</h5>
                        <Button icon="pi pi-refresh" outlined tooltip="Actualizar" aria-label="Actualizar mis boletos" onClick={reload} />
                    </div>

                    {mineError && <Message severity="error" text={mineError} className="w-full mb-3" />}

                    {profileMissing ? (
                        <EmptyState
                            icon="pi-id-card"
                            title="Primero completa tu perfil de aficionado."
                            description="Necesitas registrar tu ficha personal de aficionado antes de comprar y consultar tus boletos."
                            action={
                                canViewMyFan ? (
                                    <Button label="Ir a Mi perfil de aficionado" icon="pi pi-user-plus" onClick={() => router.push('/mi-aficionado')} />
                                ) : undefined
                            }
                        />
                    ) : (
                        <>
                            <div className="grid mb-2">
                                <div className="col-12 md:col-4">
                                    <Dropdown
                                        value={myTournamentId}
                                        options={tournamentOptions}
                                        onChange={(event) => setMyTournamentId((event.value as number | null) ?? null)}
                                        placeholder={canLoadTournaments ? 'Todos los torneos' : 'Sin permiso para listar torneos'}
                                        disabled={!canLoadTournaments}
                                        showClear
                                        className="w-full"
                                    />
                                </div>
                                <div className="col-12 md:col-4">
                                    <Dropdown
                                        value={myMatchId}
                                        options={matchOptions}
                                        onChange={(event) => setMyMatchId((event.value as number | null) ?? null)}
                                        placeholder={canLoadMatches ? 'Todos los partidos' : 'Sin permiso para listar partidos'}
                                        disabled={!canLoadMatches}
                                        filter={matchOptions.length > 6}
                                        showClear
                                        className="w-full"
                                    />
                                </div>
                                <div className="col-12 md:col-4">
                                    <Dropdown
                                        value={myPaymentStatus}
                                        options={TICKET_PAYMENT_STATUS_OPTIONS}
                                        onChange={(event) => setMyPaymentStatus((event.value as TicketPaymentStatus | null) ?? null)}
                                        placeholder="Todos los estados de pago"
                                        aria-label="Filtrar mis boletos por estado de pago"
                                        showClear
                                        className="w-full"
                                    />
                                </div>
                            </div>

                            <DataTable
                                value={loadingMine ? SKELETON_ROWS : myTickets}
                                dataKey="id"
                                paginator={!loadingMine && myTickets.length > 10}
                                rows={10}
                                emptyMessage={
                                    <EmptyState
                                        icon="pi-ticket"
                                        title={myTournamentId || myMatchId || myPaymentStatus ? 'Ningún boleto coincide con los filtros.' : 'Aún no tienes boletos comprados.'}
                                    />
                                }
                            >
                                <Column header="Código" body={mineCell((ticket) => <Tag value={ticket.code} severity="info" />, '9rem')} />
                                <Column header="Partido / Escenario" body={mineCell(renderMatchCell, '14rem')} />
                                <Column header="Localidad" body={mineCell((ticket) => ticket.location.name, '7rem')} />
                                <Column header="Precio" body={mineCell((ticket) => formatCurrencyCop(ticket.price), '5rem')} />
                                <Column header="Método / Referencia ePayco" body={mineCell(renderPaymentDetailsCell, '11rem')} />
                                <Column header="Estado pago" body={mineCell(renderPaymentStatusCell, '7rem')} />
                                <Column header="Comprado el" body={mineCell((ticket) => formatDateTime(ticket.purchasedAt), '8rem')} />
                                <Column header="Estado partido" body={mineCell(renderStatusCell, '6rem')} />
                                {(canDeleteMine || canPurchaseMine) && (
                                    <Column
                                        header="Acciones"
                                        headerClassName="w-8rem"
                                        body={(ticket: Ticket) =>
                                            loadingMine ? (
                                                <Skeleton width="5rem" height="2rem" />
                                            ) : (
                                                <div className="flex align-items-center gap-1">
                                                    {canPurchaseMine && canRetryTicketPayment(ticket) && (
                                                        <Button
                                                            icon="pi pi-refresh"
                                                            rounded
                                                            text
                                                            severity="warning"
                                                            tooltip="Reintentar pago con ePayco"
                                                            tooltipOptions={{ position: 'top' }}
                                                            aria-label={`Reintentar pago del boleto ${ticket.code}`}
                                                            onClick={() =>
                                                                openPurchaseDialog('mine', ticket.match.id, ticket.location.id, ticket)
                                                            }
                                                        />
                                                    )}
                                                    {canDeleteMine && (
                                                        <Button
                                                            icon="pi pi-trash"
                                                            rounded
                                                            text
                                                            severity="danger"
                                                            tooltip={
                                                                canCancelTicket(ticket.match.status)
                                                                    ? 'Anular boleto'
                                                                    : 'Solo se anulan boletos de partidos programados'
                                                            }
                                                            tooltipOptions={{ position: 'top' }}
                                                            aria-label={`Anular boleto ${ticket.code}`}
                                                            disabled={!canCancelTicket(ticket.match.status)}
                                                            onClick={() => confirmRemove(ticket, 'mine')}
                                                        />
                                                    )}
                                                </div>
                                            )
                                        }
                                    />
                                )}
                            </DataTable>
                        </>
                    )}
                </div>
            )}

            {canViewAdmin && (
                <div className="card">
                    <h5>Gestión administrativa de boletos {!loadingAdmin && <span className="text-600 font-normal">({adminTickets.length})</span>}</h5>

                    {adminError && (
                        <div className="flex flex-column sm:flex-row sm:align-items-center gap-3 mb-3">
                            <Message severity="error" text={adminError} className="w-full" />
                            <Button label="Reintentar" icon="pi pi-refresh" outlined onClick={reload} />
                        </div>
                    )}

                    <div className="grid mb-2">
                        <div className="col-12 md:col-6 lg:col-3">
                            <SearchInput
                                value={adminCodeText}
                                onChange={setAdminCodeText}
                                ariaLabel="Buscar boleto por código"
                                placeholder="Código (ej. TKT-...)"
                                className="w-full"
                            />
                        </div>
                        <div className="col-12 md:col-6 lg:col-3">
                            <Dropdown
                                value={adminTournamentId}
                                options={tournamentOptions}
                                onChange={(event) => setAdminTournamentId((event.value as number | null) ?? null)}
                                placeholder={canLoadTournaments ? 'Todos los torneos' : 'Sin permiso para torneos'}
                                disabled={!canLoadTournaments}
                                showClear
                                className="w-full"
                            />
                        </div>
                        <div className="col-12 md:col-6 lg:col-3">
                            <Dropdown
                                value={adminMatchId}
                                options={matchOptions}
                                onChange={(event) => setAdminMatchId((event.value as number | null) ?? null)}
                                placeholder={canLoadMatches ? 'Todos los partidos' : 'Sin permiso para partidos'}
                                disabled={!canLoadMatches}
                                filter={matchOptions.length > 6}
                                showClear
                                className="w-full"
                            />
                        </div>
                        <div className="col-12 md:col-6 lg:col-3">
                            <Dropdown
                                value={adminFanId}
                                options={fanOptions}
                                onChange={(event) => setAdminFanId((event.value as number | null) ?? null)}
                                placeholder={canLoadFans ? 'Todos los aficionados' : 'Sin permiso para aficionados'}
                                disabled={!canLoadFans}
                                filter={fanOptions.length > 6}
                                showClear
                                className="w-full"
                            />
                        </div>
                        <div className="col-12 md:col-6 lg:col-3">
                            <Dropdown
                                value={adminPaymentStatus}
                                options={TICKET_PAYMENT_STATUS_OPTIONS}
                                onChange={(event) => setAdminPaymentStatus((event.value as TicketPaymentStatus | null) ?? null)}
                                placeholder="Todos los estados de pago"
                                aria-label="Filtrar boletos por estado de pago"
                                showClear
                                className="w-full"
                            />
                        </div>
                    </div>

                    <DataTable
                        value={loadingAdmin ? SKELETON_ROWS : adminTickets}
                        dataKey="id"
                        paginator={!loadingAdmin && adminTickets.length > 10}
                        rows={10}
                        emptyMessage={<EmptyState icon="pi-ticket" title="No hay boletos registrados con los filtros actuales." />}
                    >
                        <Column header="Código" body={adminCell((ticket) => <Tag value={ticket.code} severity="info" />, '9rem')} />
                        <Column
                            header="Aficionado"
                            body={adminCell(
                                (ticket) => (
                                    <div className="flex flex-column">
                                        <span className="font-medium text-900">{ticket.fan.fullName}</span>
                                        <span className="text-600 text-sm">{ticket.fan.documentNumber}</span>
                                    </div>
                                ),
                                '10rem'
                            )}
                        />
                        <Column header="Partido / Escenario" body={adminCell(renderMatchCell, '14rem')} />
                        <Column header="Localidad" body={adminCell((ticket) => ticket.location.name, '7rem')} />
                        <Column header="Precio" body={adminCell((ticket) => formatCurrencyCop(ticket.price), '5rem')} />
                        <Column header="Método / Referencia ePayco" body={adminCell(renderPaymentDetailsCell, '11rem')} />
                        <Column header="Estado pago" body={adminCell(renderPaymentStatusCell, '7rem')} />
                        <Column header="Emitido el" body={adminCell((ticket) => formatDateTime(ticket.purchasedAt), '8rem')} />
                        <Column header="Estado partido" body={adminCell(renderStatusCell, '6rem')} />
                        {canDeleteAdmin && (
                            <Column
                                header="Acciones"
                                headerClassName="w-6rem"
                                body={(ticket: Ticket) =>
                                    loadingAdmin ? (
                                        <Skeleton width="3rem" height="2rem" />
                                    ) : (
                                        <Button
                                            icon="pi pi-trash"
                                            rounded
                                            text
                                            severity="danger"
                                            tooltip={
                                                canCancelTicket(ticket.match.status)
                                                    ? 'Eliminar boleto'
                                                    : 'Solo se eliminan boletos de partidos programados'
                                            }
                                            tooltipOptions={{ position: 'top' }}
                                            aria-label={`Eliminar boleto ${ticket.code}`}
                                            disabled={!canCancelTicket(ticket.match.status)}
                                            onClick={() => confirmRemove(ticket, 'admin')}
                                        />
                                    )
                                }
                            />
                        )}
                    </DataTable>
                </div>
            )}

            <TicketPurchaseDialog
                visible={dialog.visible}
                mode={dialog.mode}
                initialMatchId={dialog.matchId}
                initialLocationId={dialog.locationId}
                retryingTicket={dialog.retryingTicket}
                matches={matches}
                fans={fans}
                myPaymentMethods={myPaymentMethods}
                loadingMyPaymentMethods={loadingMyPaymentMethods}
                myPaymentMethodsError={myPaymentMethodsError}
                canLoadMyPaymentMethods={canLoadMyPaymentMethods}
                canLoadAvailability={canLoadAvailability}
                onHide={() => setDialog((current) => ({ ...current, visible: false, retryingTicket: null }))}
                onNavigatePaymentMethods={() => {
                    setDialog((current) => ({ ...current, visible: false, retryingTicket: null }));
                    router.push('/metodos-pago');
                }}
                onSubmit={handleDialogSubmit}
            />
        </>
    );
}

