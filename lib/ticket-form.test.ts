import { describe, expect, it } from 'vitest';
import { MatchTicketAvailability } from '@/types/sports';
import {
    availabilityTag,
    canCancelTicket,
    canPurchaseTicketForMatch,
    canRetryTicketPayment,
    createEmptyTicketForm,
    occupancyPercentage,
    TICKET_PAYMENT_STATUS_LABELS,
    TICKET_PAYMENT_STATUS_OPTIONS,
    TICKET_PAYMENT_STATUS_SEVERITY,
    toCreateTicketPayload,
    toPurchaseTicketPayload,
    validateTicketForm
} from './ticket-form';

const sampleAvailability: MatchTicketAvailability = {
    matchId: 10,
    matchStatus: 'SCHEDULED',
    scheduledAt: '2026-11-28T20:00:00.000Z',
    venueId: 3,
    venueName: 'Estadio Palogrande',
    totalCapacity: 100,
    totalSold: 92,
    totalAvailable: 8,
    locations: [
        { locationId: 1, locationName: 'Oriental', active: true, capacity: 50, sold: 50, available: 0, soldOut: true },
        { locationId: 2, locationName: 'Occidental', active: true, capacity: 30, sold: 26, available: 4, soldOut: false },
        { locationId: 3, locationName: 'Norte', active: true, capacity: 20, sold: 4, available: 16, soldOut: false },
        { locationId: 4, locationName: 'Sur', active: false, capacity: 10, sold: 0, available: 10, soldOut: false }
    ]
};

describe('ticket-form', () => {
    it('restringe compra, reintento y cancelación a partidos SCHEDULED y calcula ocupación', () => {
        expect(canPurchaseTicketForMatch('SCHEDULED')).toBe(true);
        expect(canPurchaseTicketForMatch('IN_PROGRESS')).toBe(false);
        expect(canCancelTicket('SCHEDULED')).toBe(true);
        expect(canCancelTicket('FINISHED')).toBe(false);

        expect(canRetryTicketPayment({ paymentStatus: 'REJECTED', match: { status: 'SCHEDULED' } as never })).toBe(true);
        expect(canRetryTicketPayment({ paymentStatus: 'PENDING', match: { status: 'SCHEDULED' } as never })).toBe(false);
        expect(canRetryTicketPayment({ paymentStatus: 'APPROVED', match: { status: 'SCHEDULED' } as never })).toBe(false);
        expect(canRetryTicketPayment({ paymentStatus: 'REJECTED', match: { status: 'IN_PROGRESS' } as never })).toBe(false);

        expect(TICKET_PAYMENT_STATUS_LABELS).toEqual({
            PENDING: 'Pendiente',
            APPROVED: 'Aprobado',
            REJECTED: 'Rechazado'
        });
        expect(TICKET_PAYMENT_STATUS_SEVERITY).toEqual({
            PENDING: 'warning',
            APPROVED: 'success',
            REJECTED: 'danger'
        });
        expect(TICKET_PAYMENT_STATUS_OPTIONS).toEqual([
            { label: 'Pendiente', value: 'PENDING' },
            { label: 'Aprobado', value: 'APPROVED' },
            { label: 'Rechazado', value: 'REJECTED' }
        ]);

        expect(occupancyPercentage(50, 100)).toBe(50);
        expect(occupancyPercentage(0, 0)).toBe(0);

        expect(availabilityTag(sampleAvailability.locations[0])).toEqual({ label: 'Agotada', severity: 'danger' });
        expect(availabilityTag(sampleAvailability.locations[1])).toEqual({ label: 'Últimos cupos', severity: 'warning' });
        expect(availabilityTag(sampleAvailability.locations[2])).toEqual({ label: 'Disponible', severity: 'success' });
        expect(availabilityTag(sampleAvailability.locations[3])).toEqual({ label: 'Inactiva', severity: 'info' });
    });

    it('valida localidad, método de pago y precio obligatorio en compra propia con ePayco', () => {
        const soldOutValues = { ...createEmptyTicketForm(10, 1, 5, 50000) };
        expect(validateTicketForm(soldOutValues, false, sampleAvailability).locationId).toContain('no tiene cupos');

        const inactiveValues = { ...createEmptyTicketForm(10, 4, 5, 50000) };
        expect(validateTicketForm(inactiveValues, false, sampleAvailability).locationId).toContain('inactiva');

        const missingLocation = { ...createEmptyTicketForm(10, 999, 5, 50000) };
        expect(validateTicketForm(missingLocation, false, sampleAvailability).locationId).toContain('no pertenece');

        const missingMethodAndPrice = createEmptyTicketForm(10, 2);
        const ownErrors = validateTicketForm(missingMethodAndPrice, false, sampleAvailability);
        expect(ownErrors.fanPaymentMethodId).toContain('método de pago');
        expect(ownErrors.price).toContain('obligatorio');

        const zeroPriceOwn = createEmptyTicketForm(10, 2, 5, 0);
        expect(validateTicketForm(zeroPriceOwn, false, sampleAvailability).price).toContain('mayor a 0');

        const validOwn = createEmptyTicketForm(10, 2, 5, 85000.5);
        expect(validateTicketForm(validOwn, false, sampleAvailability)).toEqual({});

        const validAdminFree = { ...createEmptyTicketForm(10, 2), fanId: 7, price: null };
        expect(validateTicketForm(validAdminFree, true, sampleAvailability)).toEqual({});
    });

    it('construye payloads de compra propia con método de pago y emisión administrativa', () => {
        const values = { fanId: 7, matchId: 10, locationId: 3, fanPaymentMethodId: 9, price: 45000.555 };
        expect(toPurchaseTicketPayload(values)).toEqual({
            matchId: 10,
            locationId: 3,
            fanPaymentMethodId: 9,
            price: 45000.56
        });
        expect(toCreateTicketPayload(values)).toEqual({ fanId: 7, matchId: 10, locationId: 3, price: 45000.56 });

        const freeTicket = { fanId: 7, matchId: 10, locationId: 3, fanPaymentMethodId: null, price: null };
        expect(toCreateTicketPayload(freeTicket)).toEqual({ fanId: 7, matchId: 10, locationId: 3 });
    });
});

