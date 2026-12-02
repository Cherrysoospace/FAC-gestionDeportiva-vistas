import { afterEach, describe, expect, it, vi } from 'vitest';
import { EpaycoCheckout, Ticket } from '@/types/sports';
import {
    buildEpaycoCheckoutData,
    EPAYCO_CHECKOUT_SCRIPT_URL,
    findTicketForEpaycoReturn,
    openEpaycoCheckout,
    resetEpaycoScriptLoader
} from './epayco-checkout';

const baseCheckout: EpaycoCheckout = {
    publicKey: 'pk_test_123456',
    test: true,
    invoice: 'TKT-2026-0001',
    name: 'Boleta Nacional vs Millonarios',
    description: 'Localidad Occidental - Estadio Atanasio Girardot',
    currency: 'COP',
    amount: '85000.00',
    tax: '0',
    taxBase: '85000.00',
    country: 'co',
    lang: 'es',
    external: 'false',
    confirmationUrl: 'https://api.example.com/gestion-deportiva/tickets/epayco/confirmation',
    responseUrl: 'https://app.example.com/boletos/respuesta',
    extra1: '15',
    extra2: '10',
    extra3: '2',
    customer: {
        name: 'Laura Gómez',
        email: 'laura@example.com',
        documentNumber: '1020304050',
        phone: '3001234567'
    }
};

const makeTicket = (overrides: Partial<Ticket>): Ticket => ({
    id: 1,
    code: 'TKT-2026-0001',
    price: 85000,
    paymentStatus: 'PENDING',
    epaycoRef: null,
    epaycoTransactionId: null,
    paidAt: null,
    purchasedAt: '2026-12-01T15:00:00.000Z',
    match: {
        id: 10,
        scheduledAt: '2026-12-10T20:00:00.000Z',
        status: 'SCHEDULED',
        homeTeamName: 'Nacional',
        awayTeamName: 'Millonarios',
        venueId: 1,
        venueName: 'Estadio Atanasio Girardot'
    },
    location: { id: 2, name: 'Occidental', capacity: 1000 },
    fan: {
        id: 5,
        fullName: 'Laura Gómez',
        documentNumber: '1020304050',
        email: 'laura@example.com'
    },
    paymentMethod: {
        id: 3,
        alias: 'Visa principal',
        reference: '****1234',
        paymentMethodId: 1,
        paymentMethodName: 'Tarjeta crédito',
        paymentMethodType: 'CARD'
    },
    ...overrides
});

describe('epayco-checkout', () => {
    afterEach(() => {
        delete window.ePayco;
        document.head.innerHTML = '';
        resetEpaycoScriptLoader();
        vi.restoreAllMocks();
    });

    it('mapea exactamente los parámetros de checkout del backend sin incluir llaves privadas', () => {
        const withPhone = buildEpaycoCheckoutData(baseCheckout);
        expect(withPhone).toEqual({
            name: 'Boleta Nacional vs Millonarios',
            description: 'Localidad Occidental - Estadio Atanasio Girardot',
            invoice: 'TKT-2026-0001',
            currency: 'COP',
            amount: '85000.00',
            tax_base: '85000.00',
            tax: '0',
            country: 'co',
            lang: 'es',
            external: 'false',
            extra1: '15',
            extra2: '10',
            extra3: '2',
            confirmation: 'https://api.example.com/gestion-deportiva/tickets/epayco/confirmation',
            response: 'https://app.example.com/boletos/respuesta',
            name_billing: 'Laura Gómez',
            email_billing: 'laura@example.com',
            number_doc_billing: '1020304050',
            mobilephone_billing: '3001234567'
        });

        const withoutPhone = buildEpaycoCheckoutData({
            ...baseCheckout,
            customer: { ...baseCheckout.customer, phone: null }
        });
        expect(withoutPhone).not.toHaveProperty('mobilephone_billing');
        expect(withoutPhone).not.toHaveProperty('p_key');
        expect(withoutPhone).not.toHaveProperty('privateKey');
    });

    it('rechaza cuando falta la llave pública', async () => {
        await expect(openEpaycoCheckout({ ...baseCheckout, publicKey: '   ' })).rejects.toThrow(
            'llave pública válida'
        );
    });

    it('configura y abre la pasarela cuando window.ePayco ya está disponible', async () => {
        const openMock = vi.fn();
        const configureMock = vi.fn().mockReturnValue({ open: openMock });
        window.ePayco = { checkout: { configure: configureMock } };

        await openEpaycoCheckout(baseCheckout);

        expect(configureMock).toHaveBeenCalledWith({ key: 'pk_test_123456', test: true });
        expect(openMock).toHaveBeenCalledWith(buildEpaycoCheckoutData(baseCheckout));
    });

    it('inyecta checkout.js una sola vez y abre la pasarela al cargar el script', async () => {
        const openMock = vi.fn();
        const configureMock = vi.fn().mockReturnValue({ open: openMock });

        const promise = openEpaycoCheckout(baseCheckout);

        const script = document.querySelector<HTMLScriptElement>(`script[src="${EPAYCO_CHECKOUT_SCRIPT_URL}"]`);
        expect(script).not.toBeNull();
        expect(document.querySelectorAll(`script[src="${EPAYCO_CHECKOUT_SCRIPT_URL}"]`)).toHaveLength(1);

        window.ePayco = { checkout: { configure: configureMock } };
        script?.dispatchEvent(new Event('load'));

        await promise;

        expect(configureMock).toHaveBeenCalledWith({ key: 'pk_test_123456', test: true });
        expect(openMock).toHaveBeenCalledTimes(1);
    });

    it('encuentra el boleto en retorno por epaycoRef, epaycoTransactionId o código de factura', () => {
        const tickets = [
            makeTicket({ id: 1, code: 'TKT-1', epaycoRef: '9001', epaycoTransactionId: 'TX-1' }),
            makeTicket({ id: 2, code: 'TKT-2', epaycoRef: null, epaycoTransactionId: null })
        ];

        expect(findTicketForEpaycoReturn(tickets, '9001', null)?.id).toBe(1);
        expect(findTicketForEpaycoReturn(tickets, 'TX-1', null)?.id).toBe(1);
        expect(findTicketForEpaycoReturn(tickets, '9999', 'TKT-2')?.id).toBe(2);
        expect(findTicketForEpaycoReturn(tickets, '9999', 'TKT-NO-EXISTE')).toBeNull();
    });
});

