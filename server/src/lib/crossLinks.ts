import { Prisma } from '@prisma/client';
import { prisma } from '../db';

/** Serializable transactions retry write conflicts, including competing link requests. */
export async function crossLinkTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      const retryable = error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || (error.code === 'P2010' &&
          ['40001', '40P01'].includes(String(error.meta?.code))));
      if (attempt < 2 && retryable) continue;
      throw error;
    }
  }
}

/** Lock the card before checking its link so concurrent link requests serialize. */
export async function lockCard(tx: Prisma.TransactionClient, id: string, userId: string) {
  await tx.$queryRaw`SELECT id FROM "KanbanCard" WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
  return tx.kanbanCard.findFirst({ where: { id, userId } });
}

export async function detachEventsForCards(tx: Prisma.TransactionClient, userId: string, cardIds: string[]) {
  if (!cardIds.length) return [];
  const events = await tx.calendarEvent.findMany({ where: { userId, linkedCardId: { in: cardIds } } });
  if (events.length) await tx.calendarEvent.updateMany({
    where: { id: { in: events.map((event) => event.id) }, userId }, data: { linkedCardId: null },
  });
  return events.map((event) => ({ ...event, linkedCardId: null }));
}

export async function detachCardsForEvents(tx: Prisma.TransactionClient, userId: string, eventIds: string[]) {
  if (!eventIds.length) return [];
  const cards = await tx.kanbanCard.findMany({ where: { userId, linkedEventId: { in: eventIds } } });
  if (cards.length) await tx.kanbanCard.updateMany({
    where: { id: { in: cards.map((card) => card.id) }, userId }, data: { linkedEventId: null },
  });
  return cards.map((card) => ({ ...card, linkedEventId: null }));
}
