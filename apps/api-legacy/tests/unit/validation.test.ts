import {
  emailSchema,
  passwordSchema,
  amountSchema,
  uuidSchema,
  paginationSchema,
  transactionTypeSchema,
} from '../../src/utils/validation.js';

describe('Validation Schemas', () => {
  describe('emailSchema', () => {
    it('should accept valid email', () => {
      expect(emailSchema.parse('test@example.com')).toBe('test@example.com');
    });

    it('should normalize to lowercase', () => {
      expect(emailSchema.parse('TEST@EXAMPLE.COM')).toBe('test@example.com');
    });

    it('should trim whitespace', () => {
      expect(emailSchema.parse('  test@example.com  ')).toBe('test@example.com');
    });

    it('should reject invalid email', () => {
      expect(() => emailSchema.parse('invalid')).toThrow();
      expect(() => emailSchema.parse('invalid@')).toThrow();
      expect(() => emailSchema.parse('@example.com')).toThrow();
    });
  });

  describe('passwordSchema', () => {
    it('should accept strong password', () => {
      expect(passwordSchema.parse('SecurePass123!')).toBe('SecurePass123!');
    });

    it('should reject short password', () => {
      expect(() => passwordSchema.parse('Short1!')).toThrow();
    });

    it('should reject password without uppercase', () => {
      expect(() => passwordSchema.parse('lowercase123!')).toThrow();
    });

    it('should reject password without lowercase', () => {
      expect(() => passwordSchema.parse('UPPERCASE123!')).toThrow();
    });

    it('should reject password without number', () => {
      expect(() => passwordSchema.parse('NoNumber!!')).toThrow();
    });

    it('should reject password without special character', () => {
      expect(() => passwordSchema.parse('NoSpecial123')).toThrow();
    });
  });

  describe('amountSchema', () => {
    it('should accept positive decimal', () => {
      expect(amountSchema.parse(100.5)).toBe(100.5);
    });

    it('should accept integer', () => {
      expect(amountSchema.parse(100)).toBe(100);
    });

    it('should reject negative amount', () => {
      expect(() => amountSchema.parse(-100)).toThrow();
    });

    it('should reject zero', () => {
      expect(() => amountSchema.parse(0)).toThrow();
    });

    it('should reject more than 2 decimal places', () => {
      expect(() => amountSchema.parse(100.123)).toThrow();
    });
  });

  describe('uuidSchema', () => {
    it('should accept valid UUID', () => {
      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      expect(uuidSchema.parse(uuid)).toBe(uuid);
    });

    it('should reject invalid UUID', () => {
      expect(() => uuidSchema.parse('invalid')).toThrow();
      expect(() => uuidSchema.parse('550e8400-e29b-41d4-a716')).toThrow();
    });
  });

  describe('paginationSchema', () => {
    it('should use defaults when not provided', () => {
      const result = paginationSchema.parse({});
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should parse string values', () => {
      const result = paginationSchema.parse({ page: '2', limit: '50' });
      expect(result.page).toBe(2);
      expect(result.limit).toBe(50);
    });

    it('should cap limit at 100', () => {
      expect(() => paginationSchema.parse({ limit: '200' })).toThrow();
    });
  });

  describe('transactionTypeSchema', () => {
    it('should accept expense', () => {
      expect(transactionTypeSchema.parse('expense')).toBe('expense');
    });

    it('should accept income', () => {
      expect(transactionTypeSchema.parse('income')).toBe('income');
    });

    it('should reject invalid type', () => {
      expect(() => transactionTypeSchema.parse('invalid')).toThrow();
    });
  });
});
