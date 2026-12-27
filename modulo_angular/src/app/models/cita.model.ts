export interface CitaTatuaje {
  id: string;
  cliente: string;
  fecha: string;
  estilo: string; // Ej: Realismo, Tradicional, Blackwork
  tatuador: string;
  zonaCuerpo: string;
  estado: string;
  precio: number;
  observaciones: string;
  sizeCm?: number | null;
  tattooReferenceUrl?: string | null;
  catalogDesignId?: string | null;
  catalogImageUrl?: string | null;
  paymentReceiptUrl?: string | null;
  paymentMethod?: 'transfer' | 'simulated' | 'none';
  simulatedPaymentAmount?: number | null;
  simulatedPaymentReference?: string | null;
  depositAmountDue?: number | null;
  depositDiscountCode?: string | null;
  referralSource?: string | null;
  feedbackContactConsent?: boolean;
  aiAnalysis?: {
    style: string;
    colors: string[];
    lineDetail: string;
    shading: string;
    complexity: string;
    elements: string[];
    explanation: string;
  } | null;
  originalPrice?: number | null;
  paymentVerifiedAt?: string | null;
  userId?: string;
}