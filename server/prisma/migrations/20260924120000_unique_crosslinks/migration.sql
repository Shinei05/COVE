-- Remove legacy dangling, cross-user, and one-sided soft links before enforcing uniqueness.
UPDATE "KanbanCard" AS card SET "linkedEventId" = NULL
WHERE card."linkedEventId" IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM "CalendarEvent" AS event
  WHERE event.id = card."linkedEventId" AND event."linkedCardId" = card.id
    AND event."userId" = card."userId"
);

UPDATE "CalendarEvent" AS event SET "linkedCardId" = NULL
WHERE event."linkedCardId" IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM "KanbanCard" AS card
  WHERE card.id = event."linkedCardId" AND card."linkedEventId" = event.id
    AND card."userId" = event."userId"
);

CREATE UNIQUE INDEX "CalendarEvent_linkedCardId_key" ON "CalendarEvent"("linkedCardId");
CREATE UNIQUE INDEX "KanbanCard_linkedEventId_key" ON "KanbanCard"("linkedEventId");
