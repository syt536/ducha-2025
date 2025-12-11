export interface BusinessDayOptions {
    holidays?: Set<string>;
}
export declare const isWorkingDay: (date: Date, options?: BusinessDayOptions) => boolean;
export declare const addWorkingDays: (start: Date, days: number, options?: BusinessDayOptions) => Date;
export declare const countRemainingWorkingDays: (start: Date, end: Date, options?: BusinessDayOptions) => number;
