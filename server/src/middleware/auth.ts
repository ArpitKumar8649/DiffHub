import { Request, Response, NextFunction } from "express";
import * as admin from "firebase-admin";
import { prisma } from "../db/client";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "fallback-secret-for-dev";

// Initialize Firebase Admin (requires GOOGLE_APPLICATION_CREDENTIALS or explicit config in production)
if (!admin.apps.length) {
  admin.initializeApp();
}

export interface AuthRequest extends Request {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  user?: any;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const verifyToken = async (token: string): Promise<any> => {
  // Try custom JWT first
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded;
  } catch (err) {
    // If it fails, it might be a Firebase token
  }

  // Try Firebase token
  return await admin.auth().verifyIdToken(token);
};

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
    const decodedToken = await verifyToken(token);
    (req as AuthRequest).user = decodedToken;
    next();
  } catch (error) {
    console.error("Auth verification error:", error);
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
    const decodedToken = await verifyToken(token);
    (req as AuthRequest).user = decodedToken;
    next();
  } catch (error) {
    // Ignore error for optional auth
    next();
  }
};
