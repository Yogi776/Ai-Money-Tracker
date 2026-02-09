/**
 * Money value object -- handles safe arithmetic for financial calculations.
 *
 * All internal representation is in the smallest currency unit (e.g. paise for INR).
 * This avoids floating-point rounding issues.
 */
export class Money {
  private readonly amountInMinorUnit: number;
  readonly currency: string;

  private constructor(amountInMinorUnit: number, currency: string) {
    this.amountInMinorUnit = Math.round(amountInMinorUnit);
    this.currency = currency;
  }

  /** Create Money from a major-unit amount (e.g. 100.50 INR). */
  static fromMajor(amount: number, currency = 'INR'): Money {
    return new Money(Math.round(amount * 100), currency);
  }

  /** Create Money from a minor-unit amount (e.g. 10050 paise). */
  static fromMinor(amountInMinorUnit: number, currency = 'INR'): Money {
    return new Money(amountInMinorUnit, currency);
  }

  static zero(currency = 'INR'): Money {
    return new Money(0, currency);
  }

  /** Returns amount in major units (e.g. 100.50). */
  toMajor(): number {
    return this.amountInMinorUnit / 100;
  }

  /** Returns amount in minor units (e.g. 10050). */
  toMinor(): number {
    return this.amountInMinorUnit;
  }

  add(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.amountInMinorUnit + other.amountInMinorUnit, this.currency);
  }

  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.amountInMinorUnit - other.amountInMinorUnit, this.currency);
  }

  multiply(factor: number): Money {
    return new Money(Math.round(this.amountInMinorUnit * factor), this.currency);
  }

  isZero(): boolean {
    return this.amountInMinorUnit === 0;
  }

  isPositive(): boolean {
    return this.amountInMinorUnit > 0;
  }

  isNegative(): boolean {
    return this.amountInMinorUnit < 0;
  }

  equals(other: Money): boolean {
    return (
      this.amountInMinorUnit === other.amountInMinorUnit && this.currency === other.currency
    );
  }

  greaterThan(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.amountInMinorUnit > other.amountInMinorUnit;
  }

  lessThan(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.amountInMinorUnit < other.amountInMinorUnit;
  }

  /** Format for display (e.g. "1,00,500.75" for INR). */
  format(locale = 'en-IN'): string {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: this.currency,
      minimumFractionDigits: 2,
    }).format(this.toMajor());
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new Error(
        `Cannot operate on different currencies: ${this.currency} vs ${other.currency}`,
      );
    }
  }
}
