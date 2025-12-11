# Overview

This document provides the complete epic and story breakdown for minyisuqiu, decomposing the requirements from the [PRD](./prd.md) into implementable stories.

**已整合上下文：** PRD + UX Design + Architecture - 本文档包含完整的交互细节和技术实现指导。

## Epic概览

本项目包含 **8个Epic**，按价值交付顺序排列：

1. **Epic 1: 基础设施与认证** - 建立项目基础、用户认证和权限体系
2. **Epic 2: 组织架构管理** - 多层级组织架构和账号管理
3. **Epic 3: 投诉登记与受理** - 四种渠道投诉登记和受理流程
4. **Epic 4: 派发与督办管理** - 智能派发和SLA时限自动化督办
5. **Epic 5: 投诉办理与审核** - 分县局办理反馈、延期申请、市局审核办结
6. **Epic 6: 移交流程** - 非公安业务移交至督察/法制/纪检
7. **Epic 7: 统计分析与可视化** - 30+图表和4大核心报表
8. **Epic 8: 消息通知与审计** - 站内消息、审计日志、系统配置

**设计原则：**
- 每个Epic交付用户价值（而非单纯技术层）
- Epic按依赖顺序排列，支持增量交付
- Story垂直切分，每个Story交付完整功能
- 所有Story包含UX交互细节和技术实现指导

---
