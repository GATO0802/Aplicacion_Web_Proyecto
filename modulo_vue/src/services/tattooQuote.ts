export interface TattooSessionEstimate {
    estimatedSessionsMin: number;
    estimatedSessionsMax: number;
}

export interface TattooPriceEstimate extends TattooSessionEstimate {
    min: number;
    max: number;
}

export interface DepositBreakdown {
    subtotal: number;
    discount: number;
    total: number;
}

export function isFullBackArea(bodyArea: string): boolean {
    const normalized = bodyArea.trim().toLocaleLowerCase('es-EC');
    return normalized === 'espalda' || normalized === 'espalda completa';
}

export function isValidTattooSize(sizeCm: number, bodyArea: string): boolean {
    return Number.isFinite(sizeCm)
        && sizeCm >= 0
        && sizeCm <= 40
        && (sizeCm > 0 || isFullBackArea(bodyArea));
}

export function calculateDepositAmount(price: number): number {
    if (!Number.isFinite(price) || price < 0) {
        throw new Error('El precio de la cotización no es válido.');
    }
    return Math.round(price * 25) / 100;
}

export function applyDepositCoupon(subtotal: number, coupon: string | null): DepositBreakdown {
    if (!Number.isFinite(subtotal) || subtotal < 0) {
        throw new Error('El importe del abono no es válido.');
    }
    const discount = coupon?.trim().toUpperCase() === 'BIENVENIDA10'
        ? Math.round(subtotal * 10) / 100
        : 0;
    return {
        subtotal,
        discount,
        total: Math.round((subtotal - discount) * 100) / 100
    };
}

export function calculateDepositBreakdown(price: number, coupon: string | null): DepositBreakdown {
    return applyDepositCoupon(calculateDepositAmount(price), coupon);
}

export function estimateTattooPrice(
    sizeCm: number,
    bodyArea: string,
    sessions: TattooSessionEstimate,
    pricePerSession = false
): TattooPriceEstimate {
    if (!isValidTattooSize(sizeCm, bodyArea)) {
        throw new Error('Indica un tamaño entre 1 y 40 cm; 0 cm solo se permite para espalda completa.');
    }

    const { estimatedSessionsMin, estimatedSessionsMax } = sessions;
    if (
        !Number.isInteger(estimatedSessionsMin)
        || !Number.isInteger(estimatedSessionsMax)
        || estimatedSessionsMin < 1
        || estimatedSessionsMax > 8
        || estimatedSessionsMin > estimatedSessionsMax
    ) {
        throw new Error('El análisis no devolvió un rango válido de sesiones.');
    }

    const fullBack = sizeCm === 0 && isFullBackArea(bodyArea);
    if (!pricePerSession && !fullBack && sizeCm <= 5) {
        return { min: 30, max: 60, estimatedSessionsMin, estimatedSessionsMax };
    }
    if (!pricePerSession && !fullBack && sizeCm <= 7) {
        return { min: 30, max: 150, estimatedSessionsMin, estimatedSessionsMax };
    }
    if (!pricePerSession && !fullBack && sizeCm <= 15) {
        return { min: 70, max: 150, estimatedSessionsMin, estimatedSessionsMax };
    }

    return {
        min: estimatedSessionsMin * 180,
        max: estimatedSessionsMax * 350,
        estimatedSessionsMin,
        estimatedSessionsMax
    };
}
