export interface AuditContext {
    ipAddress?: string;
    userAgent?: string;
}
export interface ExtendedAuditContext extends AuditContext {
    deviceType?: 'desktop' | 'mobile' | 'tablet';
    os?: string;
    browser?: string;
}
