import { Module, Global } from '@nestjs/common';
import { DataScopeService } from './services/data-scope.service';
import { OrganizationTreeCacheService } from './services/organization-tree-cache.service';

/**
 * CommonModule - 通用模块
 * 提供全局可用的共享服务和守卫
 */
@Global()
@Module({
  providers: [DataScopeService, OrganizationTreeCacheService],
  exports: [DataScopeService, OrganizationTreeCacheService],
})
export class CommonModule {}
