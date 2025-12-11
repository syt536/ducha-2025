export var OrganizationType;
(function (OrganizationType) {
    OrganizationType["CITY"] = "CITY";
    OrganizationType["DISTRICT"] = "DISTRICT";
    OrganizationType["TRAFFIC"] = "TRAFFIC";
    OrganizationType["SPECIAL_UNIT"] = "SPECIAL_UNIT";
    OrganizationType["TRANSFER"] = "TRANSFER";
})(OrganizationType || (OrganizationType = {}));
export var UserRole;
(function (UserRole) {
    UserRole["SYSTEM_ADMIN"] = "SYSTEM_ADMIN";
    UserRole["CITY_ADMIN"] = "CITY_ADMIN";
    UserRole["CITY_OPERATOR"] = "CITY_OPERATOR";
    UserRole["DISTRICT_ADMIN"] = "DISTRICT_ADMIN";
    UserRole["DISTRICT_HANDLER"] = "DISTRICT_HANDLER";
    UserRole["TRANSFER_HANDLER"] = "TRANSFER_HANDLER";
})(UserRole || (UserRole = {}));
export var ComplaintStatus;
(function (ComplaintStatus) {
    ComplaintStatus["REGISTERED"] = "REGISTERED";
    ComplaintStatus["ACCEPTED"] = "ACCEPTED";
    ComplaintStatus["DISPATCHED"] = "DISPATCHED";
    ComplaintStatus["PROCESSING"] = "PROCESSING";
    ComplaintStatus["FEEDBACK_SUBMITTED"] = "FEEDBACK_SUBMITTED";
    ComplaintStatus["REVIEW_APPROVED"] = "REVIEW_APPROVED";
    ComplaintStatus["RETURNED"] = "RETURNED";
    ComplaintStatus["COMPLETED"] = "COMPLETED";
    ComplaintStatus["TRANSFERRED"] = "TRANSFERRED";
    ComplaintStatus["TRANSFER_PROCESSING"] = "TRANSFER_PROCESSING";
    ComplaintStatus["TRANSFER_FEEDBACK"] = "TRANSFER_FEEDBACK";
    ComplaintStatus["TRANSFER_COMPLETED"] = "TRANSFER_COMPLETED";
    ComplaintStatus["EXTENSION_PENDING"] = "EXTENSION_PENDING";
})(ComplaintStatus || (ComplaintStatus = {}));
export var ComplaintChannel;
(function (ComplaintChannel) {
    ComplaintChannel["PHONE"] = "PHONE";
    ComplaintChannel["LETTER"] = "LETTER";
    ComplaintChannel["VISIT"] = "VISIT";
    ComplaintChannel["ONLINE"] = "ONLINE";
})(ComplaintChannel || (ComplaintChannel = {}));
export var ComplaintCategory;
(function (ComplaintCategory) {
    ComplaintCategory["LAW_ENFORCEMENT"] = "LAW_ENFORCEMENT";
    ComplaintCategory["TRAFFIC"] = "TRAFFIC";
    ComplaintCategory["SERVICE_WINDOW"] = "SERVICE_WINDOW";
    ComplaintCategory["NOISE"] = "NOISE";
    ComplaintCategory["DOG_MANAGEMENT"] = "DOG_MANAGEMENT";
    ComplaintCategory["FIRE_SAFETY"] = "FIRE_SAFETY";
    ComplaintCategory["OTHER"] = "OTHER";
})(ComplaintCategory || (ComplaintCategory = {}));
export var Satisfaction;
(function (Satisfaction) {
    Satisfaction["SATISFIED"] = "SATISFIED";
    Satisfaction["UNSATISFIED"] = "UNSATISFIED";
})(Satisfaction || (Satisfaction = {}));
export var HolidayType;
(function (HolidayType) {
    HolidayType["HOLIDAY"] = "HOLIDAY";
    HolidayType["WORKDAY"] = "WORKDAY";
})(HolidayType || (HolidayType = {}));
export var UserStatus;
(function (UserStatus) {
    UserStatus["ACTIVE"] = "ACTIVE";
    UserStatus["DISABLED"] = "DISABLED";
})(UserStatus || (UserStatus = {}));
export var OrgStatus;
(function (OrgStatus) {
    OrgStatus["ACTIVE"] = "ACTIVE";
    OrgStatus["DISABLED"] = "DISABLED";
})(OrgStatus || (OrgStatus = {}));
export var NotificationType;
(function (NotificationType) {
    NotificationType["COMPLAINT_DISPATCHED"] = "COMPLAINT_DISPATCHED";
    NotificationType["COMPLAINT_OVERDUE_WARNING"] = "COMPLAINT_OVERDUE_WARNING";
    NotificationType["COMPLAINT_OVERDUE"] = "COMPLAINT_OVERDUE";
    NotificationType["FEEDBACK_SUBMITTED"] = "FEEDBACK_SUBMITTED";
    NotificationType["FEEDBACK_RETURNED"] = "FEEDBACK_RETURNED";
    NotificationType["TRANSFER_RECEIVED"] = "TRANSFER_RECEIVED";
    NotificationType["EXTENSION_RESULT"] = "EXTENSION_RESULT";
    NotificationType["COMPLAINT_COMPLETED"] = "COMPLAINT_COMPLETED";
})(NotificationType || (NotificationType = {}));
//# sourceMappingURL=prisma-enums.js.map