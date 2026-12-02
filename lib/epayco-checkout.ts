import { EpaycoCheckout, Ticket } from '@/types/sports';

export const EPAYCO_CHECKOUT_SCRIPT_URL = 'https://checkout.epayco.co/checkout.js';
export const EPAYCO_VALIDATION_BASE_URL = 'https://secure.epayco.co/validation/v1/reference';

export interface EpaycoOpenData {
    name: string;
    description: string;
    invoice: string;
    currency: string;
    amount: string;
    tax_base: string;
    tax: string;
    country: string;
    lang: string;
    external: string;
    extra1: string;
    extra2: string;
    extra3: string;
    confirmation: string;
    response: string;
    name_billing: string;
    email_billing: string;
    number_doc_billing: string;
    mobilephone_billing?: string;
}

export interface EpaycoCheckoutHandler {
    open: (data: EpaycoOpenData) => void;
}

export interface EpaycoGlobal {
    checkout: {
        configure: (config: { key: string; test: boolean }) => EpaycoCheckoutHandler;
    };
}

export interface EpaycoCheckoutLauncher {
    open: (checkout: EpaycoCheckout) => Promise<void>;
}

export interface EpaycoValidationReceipt {
    refPayco: string;
    invoice: string | null;
    response: string | null;
    responseReason: string | null;
    transactionState: string | null;
    amount: string | null;
    currency: string | null;
    bankName: string | null;
    transactionDate: string | null;
    transactionId: string | null;
}

declare global {
    interface Window {
        ePayco?: EpaycoGlobal;
    }
}

let scriptPromise: Promise<EpaycoGlobal> | null = null;

export function resetEpaycoScriptLoader(): void {
    scriptPromise = null;
}

export function buildEpaycoCheckoutData(checkout: EpaycoCheckout): EpaycoOpenData {
    const data: EpaycoOpenData = {
        name: checkout.name,
        description: checkout.description,
        invoice: checkout.invoice,
        currency: checkout.currency,
        amount: checkout.amount,
        tax_base: checkout.taxBase,
        tax: checkout.tax,
        country: checkout.country,
        lang: checkout.lang,
        external: checkout.external,
        extra1: checkout.extra1,
        extra2: checkout.extra2,
        extra3: checkout.extra3,
        confirmation: checkout.confirmationUrl,
        response: checkout.responseUrl,
        name_billing: checkout.customer.name,
        email_billing: checkout.customer.email,
        number_doc_billing: checkout.customer.documentNumber
    };

    const phone = checkout.customer.phone?.trim();
    if (phone) {
        data.mobilephone_billing = phone;
    }

    return data;
}

export function loadEpaycoCheckoutScript(): Promise<EpaycoGlobal> {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
        return Promise.reject(new Error('La pasarela de ePayco solo puede abrirse en el navegador.'));
    }

    if (window.ePayco?.checkout?.configure) {
        return Promise.resolve(window.ePayco);
    }

    if (scriptPromise) {
        return scriptPromise;
    }

    scriptPromise = new Promise<EpaycoGlobal>((resolve, reject) => {
        const existingScript = document.querySelector<HTMLScriptElement>(
            `script[src="${EPAYCO_CHECKOUT_SCRIPT_URL}"]`
        );

        const handleLoad = () => {
            if (window.ePayco?.checkout?.configure) {
                resolve(window.ePayco);
                return;
            }
            scriptPromise = null;
            reject(new Error('El script de ePayco cargó sin exponer el objeto de checkout.'));
        };

        const handleError = () => {
            scriptPromise = null;
            reject(new Error('No se pudo cargar la pasarela de pagos de ePayco. Verifica tu conexión e inténtalo de nuevo.'));
        };

        if (existingScript) {
            existingScript.addEventListener('load', handleLoad, { once: true });
            existingScript.addEventListener('error', handleError, { once: true });
            return;
        }

        const script = document.createElement('script');
        script.src = EPAYCO_CHECKOUT_SCRIPT_URL;
        script.async = true;
        script.addEventListener('load', handleLoad, { once: true });
        script.addEventListener('error', handleError, { once: true });
        document.head.appendChild(script);
    });

    return scriptPromise;
}

export async function openEpaycoCheckout(checkout: EpaycoCheckout): Promise<void> {
    const publicKey = checkout.publicKey?.trim();
    if (!publicKey) {
        throw new Error('El servidor no devolvió una llave pública válida para abrir ePayco.');
    }

    const ePayco = await loadEpaycoCheckoutScript();
    const handler = ePayco.checkout.configure({
        key: publicKey,
        test: checkout.test
    });
    handler.open(buildEpaycoCheckoutData(checkout));
}

export const epaycoCheckoutLauncher: EpaycoCheckoutLauncher = {
    open: openEpaycoCheckout
};

function readStringField(record: Record<string, unknown>, key: string): string | null {
    const value = record[key];
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed ? trimmed : null;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
        return String(value);
    }
    return null;
}

export async function fetchEpaycoReferenceInfo(
    refPayco: string,
    signal?: AbortSignal
): Promise<EpaycoValidationReceipt | null> {
    const normalizedRef = refPayco.trim();
    if (!normalizedRef) return null;

    try {
        const response = await fetch(`${EPAYCO_VALIDATION_BASE_URL}/${encodeURIComponent(normalizedRef)}`, { signal });
        if (!response.ok) return null;

        const payload = (await response.json()) as {
            success?: boolean;
            data?: Record<string, unknown>;
        };
        if (!payload?.success || !payload.data || typeof payload.data !== 'object') {
            return null;
        }

        const data = payload.data;
        return {
            refPayco: readStringField(data, 'x_ref_payco') ?? normalizedRef,
            invoice: readStringField(data, 'x_id_invoice') ?? readStringField(data, 'x_id_factura'),
            response: readStringField(data, 'x_response'),
            responseReason: readStringField(data, 'x_response_reason_text'),
            transactionState: readStringField(data, 'x_transaction_state'),
            amount: readStringField(data, 'x_amount'),
            currency: readStringField(data, 'x_currency_code'),
            bankName: readStringField(data, 'x_bank_name'),
            transactionDate: readStringField(data, 'x_transaction_date'),
            transactionId: readStringField(data, 'x_transaction_id')
        };
    } catch {
        return null;
    }
}

export function findTicketForEpaycoReturn(
    tickets: Ticket[],
    refPayco: string | null,
    invoice: string | null
): Ticket | null {
    const normalizedRef = refPayco?.trim() ?? '';
    if (normalizedRef) {
        const byRef = tickets.find(
            (ticket) => ticket.epaycoRef === normalizedRef || ticket.epaycoTransactionId === normalizedRef
        );
        if (byRef) return byRef;
    }

    const normalizedInvoice = invoice?.trim() ?? '';
    if (normalizedInvoice) {
        return tickets.find((ticket) => ticket.code === normalizedInvoice) ?? null;
    }

    return null;
}

