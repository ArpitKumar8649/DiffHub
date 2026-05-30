import { Request, Response, NextFunction } from "express";
import * as admin from "firebase-admin";
import { prisma } from "../db/client";

// Initialize Firebase Admin (requires GOOGLE_APPLICATION_CREDENTIALS or explicit config in production)
if (!admin.apps.length) {
  admin.initializeApp();
}

export interface AuthRequest extends Request {
  user?: admin.auth.DecodedIdToken;
}

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized: Missing or invalid token" });
    return;
  }

  const token = authHeader.split("Bearer ")[1];
  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    (req as AuthRequest).user = decodedToken;
    await prisma.user.upsert({
      where: { id: decodedToken.uid },
      update: { email: decodedToken.email || "no-email" },
      create: { id: decodedToken.uid, email: decodedToken.email || "no-email" },
    });
    next();
  } catch (error) {
    console.error("Firebase auth error:", error);
    res.status(403).json({ error: "Forbidden: Invalid token" });
    return;
  }
};

// Optional auth middleware: doesn't reject if no token is present, just sets user if it is.
export const optionalAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next();
    return;
  }

  const token = authHeader.split("Bearer ")[1];
  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    (req as AuthRequest).user = decodedToken;
    await prisma.user.upsert({
      where: { id: decodedToken.uid },
      update: { email: decodedToken.email || "no-email" },
      create: { id: decodedToken.uid, email: decodedToken.email || "no-email" },
    });
    next();
  } catch (error) {
    // Ignore error for optional auth
    next();
  }
};
