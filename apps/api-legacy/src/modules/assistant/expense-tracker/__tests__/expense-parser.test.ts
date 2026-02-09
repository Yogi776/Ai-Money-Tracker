/**
 * Parser tests — validates extraction from 15+ natural language patterns.
 * Run with: npx jest expense-parser.test
 */

import { ExpenseParser } from '../expense-parser.js';

const parser = new ExpenseParser();

describe('ExpenseParser', () => {
  describe('Intent detection', () => {
    it('detects add_expense intent for "spent 500 on snacks"', () => {
      const result = parser.parse('spent 500 on snacks');
      expect(result.intent).toBe('add_expense');
    });

    it('detects add_expense intent for "food=250, transport=350"', () => {
      const result = parser.parse('food=250, transport=350');
      expect(result.intent).toBe('add_expense');
    });

    it('detects show_summary intent', () => {
      const result = parser.parse('show today\'s expenses');
      expect(result.intent).toBe('show_summary');
    });

    it('detects confirm_yes', () => {
      expect(parser.detectIntent('yes')).toBe('confirm_yes');
      expect(parser.detectIntent('save')).toBe('confirm_yes');
      expect(parser.detectIntent('looks good')).toBe('confirm_yes');
    });

    it('detects confirm_cancel', () => {
      expect(parser.detectIntent('cancel')).toBe('confirm_cancel');
      expect(parser.detectIntent('nevermind')).toBe('confirm_cancel');
    });

    it('detects correction intent', () => {
      expect(parser.detectIntent('actually food was 300')).toBe('correction');
      expect(parser.detectIntent('change food to 300')).toBe('correction');
    });

    it('detects delete intent', () => {
      expect(parser.detectIntent('delete the last expense')).toBe('delete_expense');
    });
  });

  describe('Entry extraction', () => {
    it('parses "food=250, transport=350" pattern', () => {
      const result = parser.parse('food=250, transport=350');
      expect(result.entries).toHaveLength(2);
      expect(result.entries[0].category).toBe('Food & Dining');
      expect(result.entries[0].amount).toBe(250);
      expect(result.entries[1].category).toBe('Transport');
      expect(result.entries[1].amount).toBe(350);
    });

    it('parses "lunch 200 and metro 60"', () => {
      const result = parser.parse('lunch 200 and metro 60');
      expect(result.entries.length).toBeGreaterThanOrEqual(2);
      const foodEntry = result.entries.find(e => e.category === 'Food & Dining');
      const transportEntry = result.entries.find(e => e.category === 'Transport');
      expect(foodEntry).toBeDefined();
      expect(foodEntry?.amount).toBe(200);
      expect(transportEntry).toBeDefined();
      expect(transportEntry?.amount).toBe(60);
    });

    it('parses "spent 500 on groceries"', () => {
      const result = parser.parse('spent 500 on groceries');
      expect(result.entries.length).toBeGreaterThanOrEqual(1);
      expect(result.entries[0].amount).toBe(500);
    });

    it('parses "spent 500ish on snacks" as approximate', () => {
      const result = parser.parse('spent 500ish on snacks');
      expect(result.entries.length).toBeGreaterThanOrEqual(1);
      const entry = result.entries[0];
      expect(entry.amount).toBe(500);
      expect(entry.isApprox).toBe(true);
    });

    it('parses "₹200 food"', () => {
      const result = parser.parse('₹200 food');
      expect(result.entries.length).toBeGreaterThanOrEqual(1);
      expect(result.entries[0].amount).toBe(200);
    });

    it('parses "uber 150"', () => {
      const result = parser.parse('uber 150');
      expect(result.entries.length).toBeGreaterThanOrEqual(1);
      expect(result.entries[0].category).toBe('Transport');
      expect(result.entries[0].amount).toBe(150);
    });

    it('parses "coffee at starbucks 350"', () => {
      const result = parser.parse('coffee at starbucks 350');
      expect(result.entries.length).toBeGreaterThanOrEqual(1);
      const entry = result.entries.find(e => e.category === 'Food & Dining');
      expect(entry).toBeDefined();
      expect(entry?.amount).toBe(350);
    });

    it('parses bare amount "500"', () => {
      const result = parser.parse('500');
      expect(result.entries.length).toBeGreaterThanOrEqual(1);
      expect(result.entries[0].amount).toBe(500);
      expect(result.entries[0].category).toBeUndefined();
    });

    it('parses "paid 2000 for electricity bill"', () => {
      const result = parser.parse('paid 2000 for electricity bill');
      expect(result.entries.length).toBeGreaterThanOrEqual(1);
      expect(result.entries[0].amount).toBe(2000);
    });

    it('handles comma-formatted amounts "1,500"', () => {
      const result = parser.parse('food=1,500');
      expect(result.entries[0].amount).toBe(1500);
    });
  });

  describe('Date extraction', () => {
    it('extracts "yesterday"', () => {
      const date = parser.extractDate('yesterday');
      expect(date).toBeDefined();
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const expected = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
      expect(date).toBe(expected);
    });

    it('extracts "today"', () => {
      const date = parser.extractDate('today');
      expect(date).toBeDefined();
      const today = new Date();
      const expected = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      expect(date).toBe(expected);
    });

    it('extracts ISO date "2025-01-15"', () => {
      const date = parser.extractDate('expenses for 2025-01-15');
      expect(date).toBe('2025-01-15');
    });

    it('extracts DD/MM/YYYY "15/01/2025"', () => {
      const date = parser.extractDate('log for 15/01/2025');
      expect(date).toBe('2025-01-15');
    });

    it('returns null for no date', () => {
      const date = parser.extractDate('food 200');
      expect(date).toBeNull();
    });
  });

  describe('Currency extraction', () => {
    it('detects INR from ₹', () => {
      expect(parser.extractCurrency('₹500')).toBe('INR');
    });

    it('detects USD from $', () => {
      expect(parser.extractCurrency('$50')).toBe('USD');
    });

    it('detects INR from "rs"', () => {
      expect(parser.extractCurrency('rs 500')).toBe('INR');
    });

    it('returns null for no currency', () => {
      expect(parser.extractCurrency('food 200')).toBeNull();
    });
  });

  describe('Category resolution', () => {
    it('resolves "food" to "Food & Dining"', () => {
      expect(parser.resolveCategory('food')).toBe('Food & Dining');
    });

    it('resolves "uber" to "Transport"', () => {
      expect(parser.resolveCategory('uber')).toBe('Transport');
    });

    it('resolves "netflix" to "Entertainment"', () => {
      expect(parser.resolveCategory('netflix')).toBe('Entertainment');
    });

    it('resolves "electricity" to "Bills & Utilities"', () => {
      expect(parser.resolveCategory('electricity')).toBe('Bills & Utilities');
    });

    it('capitalizes unknown categories', () => {
      expect(parser.resolveCategory('misc stuff')).toBe('Misc stuff');
    });
  });

  describe('Correction extraction', () => {
    it('extracts correction from "actually food was 300"', () => {
      const result = parser.parse('actually food was 300');
      expect(result.intent).toBe('correction');
      expect(result.correctionTarget).toBeDefined();
      expect(result.correctionTarget?.category).toBe('Food & Dining');
      expect(result.correctionTarget?.newAmount).toBe(300);
    });

    it('extracts correction from "change transport to 150"', () => {
      const result = parser.parse('change transport to 150');
      expect(result.intent).toBe('correction');
      expect(result.correctionTarget?.category).toBe('Transport');
      expect(result.correctionTarget?.newAmount).toBe(150);
    });
  });
});
