export declare enum SlaStatus {
    NORMAL = "NORMAL",
    WARNING = "WARNING",
    OVERDUE = "OVERDUE",
    COMPLETED = "COMPLETED",
    OVERDUE_COMPLETED = "OVERDUE_COMPLETED"
}
export interface SlaInfo {
    deadline: Date;
    remainingDays: number;
    status: SlaStatus;
}
export interface SlaStatusCounts {
    warning: number;
    overdue: number;
    normal: number;
    completed: number;
}
