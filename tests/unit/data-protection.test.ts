import { describe, it, expect } from 'vitest';
import { generateDataProtectionExport } from '@/lib/compliance/data-protection';

describe('Comprehensive Audit Trail & Compliance Reporting', () => {
  it('should generate a valid Data Protection Act (Act 843) export structure', () => {
    const customer = {
      id: 'cust_123',
      fullName: 'Kofi Mensah',
      email: 'kofi@example.com',
      phone: '+233200000000',
      verificationStatus: 'VERIFIED',
      idDocumentUrl: 'doc.jpg',
      licenseDocumentUrl: 'lic.jpg',
      bookings: [{}, {}],
    };

    const report = generateDataProtectionExport(customer);
    expect(report.complianceStandard).toBe('Data Protection Act, 2012 (Act 843)');
    expect(report.customerData.id).toBe('cust_123');
    expect(report.customerData.kycDocumentsCount).toBe(2);
    expect(report.customerData.bookingsCount).toBe(2);
    expect(report.dataRetentionStatus).toBe('ACTIVE');
  });
});
