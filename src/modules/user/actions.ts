"use server";

import { prisma } from "@/src/lib/db";
import { getSessionUserId } from "@/src/lib/session";

export async function deleteAccount(userId: string) {
  try {
    if (!userId || await getSessionUserId() !== userId) return { success: false, error: "Forbidden" };
    await prisma.$transaction(tx => tx.user.delete({
      where: { id: userId, Order: { none: {} } },
    }), { isolationLevel: "Serializable" });
    return { success: true };
  } catch {
    return { success: false, error: "Unable to delete this account. Contact support if it has order history." };
  }
}
