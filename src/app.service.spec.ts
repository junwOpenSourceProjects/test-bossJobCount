import { parseSalaryMidpointK } from './app.service';

describe('parseSalaryMidpointK', () => {
  it('parses monthly K ranges', () => {
    expect(parseSalaryMidpointK('35-55K')).toBe(45);
    expect(parseSalaryMidpointK('50-80K·16薪')).toBe(65);
    expect(parseSalaryMidpointK('20-30K')).toBe(25);
  });

  it('parses daily salary as monthly K (21 workdays)', () => {
    expect(parseSalaryMidpointK('300-400/天')).toBe(7.4);
  });

  it('parses yuan salaries', () => {
    expect(parseSalaryMidpointK('15000-20000')).toBe(17.5);
  });

  it('returns null for unparsable values', () => {
    expect(parseSalaryMidpointK('')).toBeNull();
    expect(parseSalaryMidpointK('面议')).toBeNull();
  });
});
