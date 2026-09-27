ALTER TABLE "Board" ADD COLUMN "starred" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "KanbanCard"
  ADD COLUMN "color" TEXT,
  ADD COLUMN "checklists" JSONB NOT NULL DEFAULT '[]'::jsonb;
