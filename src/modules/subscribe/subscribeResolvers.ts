import { randomUUID } from "node:crypto";
import { GraphQLError } from "graphql";
import { headers } from "next/headers";
import { z } from "zod";
import { verifyCsrf } from "@/src/lib/csrf";
import { prisma } from "@/src/lib/db";
import { rateLimit } from "@/src/lib/ratelimit";

const newsletterEmail = z.string().max(320).trim().toLowerCase().email().max(254);
type Input = { input: { email: string } };
type Context = { userId: string | null };
const receipt = { accepted: true };

async function verifyRequest(input: Input, context: Context) {
    if (!(await verifyCsrf())) {
        throw new GraphQLError("Request verification failed.", { extensions: { code: "FORBIDDEN" } });
    }

    const ip = (await headers()).get("x-forwarded-for")?.split(",", 1)[0]?.trim() || "unknown";
    let allowed: boolean;
    try {
        allowed = await rateLimit("newsletter:" + (context.userId ? "user:" + context.userId : "ip:" + ip), 5, "5 m");
    } catch {
        throw new GraphQLError("Newsletter is temporarily unavailable.");
    }
    if (!allowed) {
        throw new GraphQLError("Too many newsletter requests.", { extensions: { code: "RATE_LIMITED" } });
    }

    const parsed = newsletterEmail.safeParse(input.input.email);
    if (!parsed.success) {
        throw new GraphQLError("Enter a valid email address.", { extensions: { code: "BAD_USER_INPUT" } });
    }
    return parsed.data;
}

async function ownsVerifiedEmail(userId: string | null, email: string) {
    if (!userId) return false;
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, emailVerified: true, isGuest: true },
    });
    return Boolean(user?.emailVerified && !user.isGuest && user.email.trim().toLowerCase() === email);
}

export const SubscribeResolvers = {
    Mutation: {
        createSubscriber: async (_: unknown, input: Input, context: Context) => {
            const email = await verifyRequest(input, context);
            try {
                const verifiedOwner = await ownsVerifiedEmail(context.userId, email);
                await prisma.$executeRaw`
                    INSERT INTO "NewsletterSubscriber" ("id", "email", "updatedAt")
                    SELECT ${randomUUID()}, ${email}, CURRENT_TIMESTAMP
                    WHERE NOT EXISTS (
                        SELECT 1 FROM "NewsletterSubscriber" WHERE lower("email") = ${email}
                    )
                    ON CONFLICT ("email") DO NOTHING
                `;
                if (verifiedOwner) {
                    await prisma.newsletterSubscriber.updateMany({
                        where: { email: { equals: email, mode: "insensitive" }, isActive: false },
                        data: { isActive: true },
                    });
                }
            } catch {
                throw new GraphQLError("Newsletter is temporarily unavailable.");
            }
            return receipt;
        },
        unsubscribeSubscriber: async (_: unknown, input: Input, context: Context) => {
            const email = await verifyRequest(input, context);
            let verifiedOwner: boolean;
            try {
                verifiedOwner = await ownsVerifiedEmail(context.userId, email);
                if (verifiedOwner) {
                    await prisma.newsletterSubscriber.updateMany({
                        where: { email: { equals: email, mode: "insensitive" }, isActive: true },
                        data: { isActive: false },
                    });
                }
            } catch {
                throw new GraphQLError("Newsletter is temporarily unavailable.");
            }

            if (!verifiedOwner) {
                throw new GraphQLError("Sign in with the verified email address to unsubscribe.", {
                    extensions: { code: "FORBIDDEN" },
                });
            }
            return receipt;
        },
    },
};
