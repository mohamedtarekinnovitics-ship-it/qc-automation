// src/platform-testing/correlation.ts: te-st-04's correlation evidence collector (adapted,
// design §6.6). Every request a ConsoleSession makes while a CorrelationLog is bound is recorded
// here; the SDK's auto correlation fixture (test.ts) attaches the log to a failed test so the
// defect carries request-level traceability (X-Correlation-Id) without ever logging a header or
// cookie value.
export type CorrelationEntry = {
  method: string;
  path: string;
  status: number;
  correlationId: string | null;
};

export class CorrelationLog {
  private readonly records: CorrelationEntry[] = [];

  record(entry: CorrelationEntry): void {
    this.records.push(entry);
  }

  entries(): readonly CorrelationEntry[] {
    return this.records;
  }
}
