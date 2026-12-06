/** The requested vehicle does not exist (404). */
export class BookingVehicleNotFoundError extends Error {
  constructor() {
    super('Vehicle not found');
    this.name = 'BookingVehicleNotFoundError';
  }
}
