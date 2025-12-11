-- CreateIndex for Complaint (status, createdAt) for statistics aggregation
CREATE INDEX "complaints_status_created_at_idx" ON "complaints"("status", "created_at");

-- CreateIndex for Complaint (assignedOrgId, createdAt) for organization-level statistics
CREATE INDEX "complaints_assigned_org_created_at_idx" ON "complaints"("assigned_org_id", "created_at");

-- CreateIndex for WorkflowLog (complaintId, action) for return count calculation
CREATE INDEX "workflow_logs_complaint_id_action_idx" ON "workflow_logs"("complaint_id", "action");
