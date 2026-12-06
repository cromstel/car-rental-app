/** The customer named by a partner webhook does not exist (404). */
export class BookingCustomerNotFoundError extends Error {
  constructor() {
    super('Customer not found');
    this.name = 'BookingCustomerNotFoundError';
  }
}
