-- AlterEnum
ALTER TYPE "WorkflowRunStatus" ADD VALUE 'WAITING';

-- AlterTable
ALTER TABLE "Workflow" ADD COLUMN     "graph" JSONB NOT NULL DEFAULT '{}';
