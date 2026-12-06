/** The vehicle is not at the pickup branch the request named (400). */
export class BookingBranchMismatchError extends Error {
  constructor() {
    super('That vehicle is not at the selected pickup branch.');
    this.name = 'BookingBranchMismatchError';
  }
}
