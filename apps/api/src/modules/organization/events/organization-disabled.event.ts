/**
 * 组织停用事件
 * 当组织被停用时发出,用于触发级联操作
 */
export class OrganizationDisabledEvent {
  constructor(
    public readonly organizationId: string,
    public readonly organizationName: string,
  ) {}
}
