import z from "zod";
import BaseDto from "../../../comman/dto/base.dto.js";

// Volunteer ka work report: proof photos (multer -> req.files) + kya kiya uska note.
// requestId URL se aata hai, route body me merge karta hai.
export const completeRequestBodySchema = z.object({
  requestId: z
    .string({ error: "Request id is required" })
    .trim()
    .min(1, "Request id is required")
    .pipe(z.uuid("Request id must be a valid UUID")),
  note: z
    .string({ error: "Tell the requester what you did" })
    .trim()
    .min(10, "Describe the work in at least 10 characters")
    .max(1000, "Note must not exceed 1000 characters"),
});

export type CompleteRequestBodyInput = z.infer<
  typeof completeRequestBodySchema
>;

class CompleteRequestBodyDto extends BaseDto<
  typeof completeRequestBodySchema.shape
> {
  constructor() {
    super(completeRequestBodySchema);
  }
}

export default new CompleteRequestBodyDto();
