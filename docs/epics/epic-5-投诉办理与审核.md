# Epic 5: 投诉办理与审核

**Epic目标：** 实现分县局办理反馈、附件上传、延期申请，以及市局审核退回/通过/办结的完整流程。

**业务价值：** 分县局能够及时上传办理结果和证据材料，市局能够审核质量并决定是否办结，形成完整的闭环管理。

**覆盖FR:** FR41-FR60

---

## Story 5.1: 分县局标记"开始办理"

**用户故事：**
作为分县局用户，
我想将派发给我的投诉标记为"开始办理"，
以便市局了解我已接手处理。

**验收标准：**

**Given** 分县局用户查看本单位待办投诉
**When** 点击某条状态为"已派发"的投诉的"开始办理"按钮
**Then** 投诉状态更新为"办理中"
**And** 记录 WorkflowLog
**And** 显示成功提示"已开始办理"

**Prerequisites:** Story 4.2

**技术细节：**
- API: PUT /api/complaints/:id/start-processing
- 状态转换：DISPATCHED → PROCESSING

---

## Story 5.2: 上传办理反馈材料（支持多格式附件）

**用户故事：**
作为分县局用户，
我想上传办理反馈文字说明和证据材料（音频、图片、Word、Excel、PDF），
以便向市局提交完整的办理结果。

**验收标准：**

**Given** 分县局用户在投诉详情页，投诉状态为"办理中"
**When** 点击"提交反馈"按钮
**Then** 显示反馈表单，包含：
- 办理经过文本域（必填，最少50字）
- 处理结论文本域（必填）
- 满意度建议下拉（满意/不满意/无法判断）
- 附件上传区域（支持拖拽）

**Given** 用户拖拽文件到上传区
**When** 文件符合要求（音频MP3/WAV、图片JPG/PNG、文档DOCX/XLSX/PDF）
**Then** 显示上传进度条
**And** 上传成功后显示文件列表（文件名、大小、删除按钮）

**Given** 单个文件 > 50MB
**When** 上传
**Then** 提示"单个文件不能超过50MB"并拒绝上传

**Given** 累计附件 > 200MB
**When** 继续上传
**Then** 提示"该投诉附件总大小不能超过200MB"

**Given** 用户填写完整并上传附件
**When** 点击"提交反馈"
**Then** 投诉状态更新为"已反馈"
**And** 附件保存到 attachments 表
**And** 向市局发送通知"XX单位已提交反馈"
**And** 显示成功提示

**Prerequisites:** Story 5.1

**技术细节：**
- API: PUT /api/complaints/:id/feedback (multipart/form-data)
- 使用 Multer 中间件处理文件上传
- 文件存储路径：/uploads/{year}/{month}/{complaintId}/{uuid}-{filename}
- Attachment 表记录：complaintId, fileName, fileType, fileSize, filePath, uploaderId

**UX交互细节：**
- 使用 Ant Design Upload.Dragger 组件
- 支持拖拽和点击选择
- 显示上传进度百分比
- 附件列表显示缩略图（图片）或文件图标（文档/音频）
- AttachmentPanel 组件（UX Design 第475-477行）

---

## Story 5.3: 附件在线预览与下载

**用户故事：**
作为用户，
我想在投诉详情页预览和下载附件，
以便查看证据材料。

**验收标准：**

**Given** 投诉详情页显示附件列表
**When** 用户点击图片附件
**Then** 弹出图片预览对话框，支持放大、缩小、旋转、切换

**Given** 用户点击PDF附件
**When** 点击
**Then** 在新标签页中打开PDF（或内联显示）

**Given** 用户点击音频附件
**When** 点击
**Then** 显示音频播放器，支持播放、暂停、进度条

**Given** 用户点击Word/Excel附件
**When** 点击
**Then** 直接下载文件

**Given** 用户点击下载按钮
**When** 点击
**Then** 下载附件到本地

**Given** 附件访问权限校验
**When** 非授权用户尝试访问附件URL
**Then** 返回403 Forbidden

**Prerequisites:** Story 5.2

**技术细节：**
- API: GET /api/files/:id/download
- API: GET /api/files/:id/preview
- 使用 JwtAuthGuard + 数据归属校验
- 图片预览：Ant Design Image.PreviewGroup
- PDF预览：react-pdf 库或浏览器原生
- 音频播放：HTML5 <audio> 元素

---

## Story 5.4: 延期申请与审批

**用户故事：**
作为分县局用户，
我想在无法按时完成办理时申请延期，
以便获得更多时间处理复杂投诉。

**验收标准：**

**Given** 分县局用户在投诉详情页，状态为"办理中"
**When** 点击"申请延期"按钮
**Then** 弹出延期申请表单，包含：
- 延期原因文本域（必填，最少20字）
- 预计完成时间日期选择器

**Given** 用户提交延期申请
**When** 点击"提交申请"
**Then** 投诉状态临时标记为"延期审批中"（EXTENSION_PENDING）
**And** 向市局管理员发送通知
**And** 显示成功提示"延期申请已提交，等待审批"

**Given** 市局用户收到延期申请通知
**When** 进入投诉详情页
**Then** 显示延期申请信息和"同意"/"拒绝"按钮

**Given** 市局用户点击"同意"
**When** 确认操作
**Then** 重新计算 deadline（基于预计完成时间）
**And** 状态恢复为"办理中"
**And** 向分县局发送通知"延期申请已同意"

**Given** 市局用户点击"拒绝"
**When** 填写拒绝原因并确认
**Then** 状态恢复为"办理中"，deadline 不变
**And** 向分县局发送通知"延期申请已拒绝：{原因}"

**Prerequisites:** Story 5.1

**技术细节：**
- API: POST /api/complaints/:id/extension
- API: PUT /api/complaints/:id/extension/approve
- API: PUT /api/complaints/:id/extension/reject
- 状态转换：PROCESSING ↔ EXTENSION_PENDING
- 延期记录可保存在 WorkflowLog 的 details 字段（JSON）

---

## Story 5.5: 市局审核反馈

**用户故事：**
作为市局用户，
我想审核分县局提交的反馈材料，判断是否充分，
以便决定通过或退回重办。

**验收标准：**

**Given** 市局用户在待审核列表中
**When** 点击状态为"已反馈"的投诉
**Then** 详情页显示"审核"操作区，包含：
- 原始投诉信息（左侧）
- 分县局反馈内容（右侧）
- 附件列表
- 审核意见文本域
- "审核通过"和"退回重办"按钮

**Given** 用户点击"审核通过"
**When** 填写审核意见（可选）并确认
**Then** 投诉状态更新为"审核通过"
**And** 记录 WorkflowLog
**And** 显示成功提示"审核通过"

**Given** 用户点击"退回重办"
**When** 填写退回原因（必填）并确认
**Then** 投诉状态更新为"已退回"
**And** 记录 WorkflowLog 包含退回原因
**And** 向分县局发送通知"反馈已退回：{原因}"
**And** 显示成功提示"已退回"

**Given** 投诉被退回后
**When** 分县局重新提交反馈
**Then** 状态从"已退回"→"办理中"→"已反馈"（重复审核流程）

**Prerequisites:** Story 5.2, Story 5.3

**技术细节：**
- API: PUT /api/complaints/:id/review
- RequestBody: { approved: boolean, comment: string }
- 状态转换：FEEDBACK_SUBMITTED → REVIEW_APPROVED 或 RETURNED
- RETURNED → PROCESSING（分县局重新办理）

**UX交互细节：**
- 使用左右分栏布局对比原始投诉和反馈内容
- 退回原因必填，最少10字
- 退回按钮为 Danger 样式（红色）

---

## Story 5.6: 投诉办结与满意度记录

**用户故事：**
作为市局用户，
我想将审核通过的投诉标记为办结并记录满意度，
以便完成投诉闭环。

**验收标准：**

**Given** 市局用户在投诉详情页，状态为"审核通过"
**When** 点击"办结"按钮
**Then** 弹出办结确认对话框，包含：
- 满意度选择（单选：满意/不满意）
- 办结备注（可选）

**Given** 用户选择满意度并确认
**When** 点击"确认办结"
**Then** 投诉状态更新为"已办结"
**And** 记录 completedAt 时间
**And** 记录 satisfaction 字段
**And** 如果 completedAt >= deadline，标记 isOverdue = true
**And** 记录 WorkflowLog
**And** 向分县局发送通知"投诉已办结"
**And** 显示成功提示"办结成功"

**Given** 投诉已办结
**When** 任何用户查看详情
**Then** 不显示任何操作按钮（只读模式）
**And** 显示"已办结"状态Tag和办结时间

**Prerequisites:** Story 5.5

**技术细节：**
- API: PUT /api/complaints/:id/complete
- RequestBody: { satisfaction: 'SATISFIED' | 'UNSATISFIED', comment?: string }
- 状态转换：REVIEW_APPROVED → COMPLETED（终态）
- 办结后状态不可再修改

**UX交互细节：**
- 办结按钮为主按钮（警务深蓝）
- 满意度单选使用 Radio.Group，带图标（满意=笑脸，不满意=哭脸）
- 确认对话框提示"办结后将无法修改，请确认"

---
