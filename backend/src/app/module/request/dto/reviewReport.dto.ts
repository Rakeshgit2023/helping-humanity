import z from "zod";
import BaseDto from "../../../comman/dto/base.dto.js";
import { reviewHighlightValues } from "../../../comman/utils/constant.js";

// Requester volunteer ke work report ko review karta hai.
// reportId URL se aata hai, route body me merge karta hai.
// Refine se pehle wala shape: docs me .omit() isi par chalta hai (refined schema par zod throw karta hai)
export const reviewReportFieldsSchema = z.object({
  reportId: z
    .string({ error: "Report id is required" })
    .trim()
    .min(1, "Report id is required")
    .pipe(z.uuid("Report id must be a valid UUID")),
  satisfied: z.boolean({ error: "Tell us if the work was done well" }),
  rating: z
    .number({ error: "Rating is required" })
    .int("Rating must be a whole number")
    .min(1, "Rating must be between 1 and 5")
    .max(5, "Rating must be between 1 and 5"),
  comment: z
    .string()
    .trim()
    .max(500, "Comment must not exceed 500 characters")
    .optional(),
  highlights: z
    .array(z.enum(reviewHighlightValues))
    .max(reviewHighlightValues.length)
    .default([]),
});

export const reviewReportBodySchema = reviewReportFieldsSchema.superRefine(
  (data, ctx) => {
    // Khush nahi hai to wajah batana zaroori, taaki volunteer seekh sake
    if (!data.satisfied && (data.comment?.length ?? 0) < 10) {
      ctx.addIssue({
        code: "custom",
        path: ["comment"],
        message:
          "Please tell the volunteer what went wrong (at least 10 characters)",
      });
    }
  },
);

export type ReviewReportBodyInput = z.infer<typeof reviewReportBodySchema>;

class ReviewReportBodyDto extends BaseDto<
  typeof reviewReportBodySchema.shape
> {
  constructor() {
    super(reviewReportBodySchema);
  }
}

export default new ReviewReportBodyDto();
