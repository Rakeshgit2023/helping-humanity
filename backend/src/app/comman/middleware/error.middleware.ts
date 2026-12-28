import type { Request, Response, NextFunction } from "express";
import multer from "multer";
import ApiError from "../utils/api.error.js";

const multerMessages: Partial<Record<multer.ErrorCode, string>> = {
  LIMIT_FILE_SIZE: "Each image must be smaller than 5 MB",
  LIMIT_FILE_COUNT: "Too many images attached",
  LIMIT_UNEXPECTED_FILE: "Unexpected file field",
};

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  // Upload limits (too many / too large files): client error, not a server crash
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      message: multerMessages[err.code] ?? "Could not read the uploaded files",
    });
  }

  if (err?.code === "23505" || err?.cause?.code === "23505") {
    return res
      .status(409)
      .json({ success: false, message: "This record already exists" });
  }
  if (err?.code === "23503" || err?.cause?.code === "23503") {
    return res
      .status(400)
      .json({ success: false, message: "Invalid reference" });
  }

  console.error("Unhandled error reached globalErrorHandler:", err);
  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again later.",
  });
};
