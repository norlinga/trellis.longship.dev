import type { ApiClient } from "../platform/api-client";
import { publish } from "../platform/events";

export interface InvoiceDTO {
  id: string;
  customerId: string;
  amountDue: number; // minor units
  currency: string;
  status: "open" | "paid" | "void";
}

/** Creates open invoices for customers and announces them. */
export class InvoiceService {
  constructor(private readonly api: ApiClient) {}

  async createInvoice(
    customerId: string,
    amountDue: number,
    currency: string,
  ): Promise<InvoiceDTO> {
    if (amountDue <= 0) {
      throw new RangeError("amountDue must be positive minor units");
    }

    const invoice = await this.api.post<InvoiceDTO>("/invoices", {
      customerId,
      amountDue,
      currency,
      status: "open",
    });

    publish("invoice.created", { invoiceId: invoice.id, customerId });
    return invoice;
  }
}
