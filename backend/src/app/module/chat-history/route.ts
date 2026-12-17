import { Router } from "express";
import {
  authorize,
  isAuthenticated,
} from "../../comman/middleware/auth.middleware.js";
import { catchAsyncErrors } from "../../comman/middleware/catchAsyncError.js";
import { validate } from "../../comman/middleware/validate.middleware.js";
import requestIdParamDto from "../request/dto/requestIdParam.dto.js";
import * as chatHistoryController from "./controller.js";
import chatHistoryQueryDto from "./dto/chatHistory.dto.js";
import sendChatMessageDto from "./dto/sendChatMessage.dto.js";

const router: Router = Router();

router.get(
  "/:requestId/chat/history",
  isAuthenticated,
  authorize("user", "volunteer"),
  validate(requestIdParamDto, "params"),
  validate(chatHistoryQueryDto, "query"),
  catchAsyncErrors(chatHistoryController.getChatHistory),
);

router.post(
  "/:requestId/chat/messages",
  isAuthenticated,
  authorize("user", "volunteer"),
  validate(requestIdParamDto, "params"),
  validate(sendChatMessageDto, "body"),
  catchAsyncErrors(chatHistoryController.sendChatMessage),
);

export default router;
