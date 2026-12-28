import { Router } from "express";
import {
  upload,
  normalizeMultipart,
  normalizeMultipartWith,
} from "../../comman/middleware/upload.middleware.js";
import * as controller from "./controller.js";
import { catchAsyncErrors } from "../../comman/middleware/catchAsyncError.js";
import {
  authorize,
  isAuthenticated,
} from "../../comman/middleware/auth.middleware.js";
import { validate } from "../../comman/middleware/validate.middleware.js";
import createRequestDto from "./dto/createRequest.dto.js";
import requestIdParamDto from "./dto/requestIdParam.dto.js";
import acceptRequestDto from "./dto/acceptRequest.dto.js";
import broadcastListQueryDto from "./dto/broadcastListQuery.dto.js";
import completeRequestDto from "./dto/completeRequest.dto.js";
import reviewReportDto from "./dto/reviewReport.dto.js";
import { MAX_REPORT_PHOTOS } from "../../comman/utils/constant.js";

const router: Router = Router();

router.post(
  "/",
  isAuthenticated,
  authorize("user", "volunteer"),
  upload("image", 2, true).any(),
  normalizeMultipart,
  validate(createRequestDto, "body", true),
  catchAsyncErrors(controller.createRequest),
);

router.get(
  "/:requestId/volunteers",
  isAuthenticated,
  authorize("user", "volunteer"),
  validate(requestIdParamDto, "params"),
  catchAsyncErrors(controller.volunteersForRequest),
);

router.post(
  "/:requestId/accept",
  isAuthenticated,
  authorize("volunteer"),
  // lat/lng body me aate hain, requestId URL me: dono ko body me milao, phir body validate karo
  (req, _res, next) => {
    req.body = { ...req.body, requestId: req.params.requestId };
    next();
  },
  validate(acceptRequestDto, "body"),
  catchAsyncErrors(controller.acceptRequest),
);

router.post(
  "/:requestId/proceed",
  isAuthenticated,
  authorize("user", "volunteer"),
  validate(requestIdParamDto, "params"),
  catchAsyncErrors(controller.proceedWithAccepted),
);

router.post(
  "/:requestId/start",
  isAuthenticated,
  authorize("volunteer"),
  validate(requestIdParamDto, "params"),
  catchAsyncErrors(controller.startRequest),
);

router.post(
  "/:requestId/decline",
  isAuthenticated,
  authorize("volunteer"),
  validate(requestIdParamDto, "params"),
  catchAsyncErrors(controller.declineRequest),
);

// Work report: multipart/form-data — `note` + 1..MAX_REPORT_PHOTOS images in `files`
router.post(
  "/:requestId/complete",
  isAuthenticated,
  authorize("volunteer"),
  upload("image", MAX_REPORT_PHOTOS, true).any(),
  normalizeMultipartWith(MAX_REPORT_PHOTOS),
  (req, _res, next) => {
    req.body = { ...req.body, requestId: req.params.requestId };
    next();
  },
  validate(completeRequestDto, "body", true),
  catchAsyncErrors(controller.completeRequest),
);

router.get(
  "/:requestId/reports",
  isAuthenticated,
  authorize("user", "volunteer", "admin"),
  validate(requestIdParamDto, "params"),
  catchAsyncErrors(controller.requestReports),
);

router.post(
  "/reports/:reportId/review",
  isAuthenticated,
  authorize("user", "volunteer"),
  (req, _res, next) => {
    req.body = { ...req.body, reportId: req.params.reportId };
    next();
  },
  validate(reviewReportDto, "body"),
  catchAsyncErrors(controller.reviewReport),
);

router.post(
  "/:requestId/cancel",
  isAuthenticated,
  authorize("user", "volunteer"),
  validate(requestIdParamDto, "params"),
  catchAsyncErrors(controller.cancelRequest),
);

router.get(
  "/my-broadcasts",
  isAuthenticated,
  authorize("volunteer"),
  validate(broadcastListQueryDto, "query"),
  catchAsyncErrors(controller.myBroadcasts),
);

// Requester: reports waiting for their review (across all their requests)
router.get(
  "/pending-reviews",
  isAuthenticated,
  authorize("user", "volunteer", "admin"),
  catchAsyncErrors(controller.pendingReviews),
);

// Volunteer dashboard: rating, verified jobs, every review
router.get(
  "/my-work",
  isAuthenticated,
  authorize("volunteer"),
  catchAsyncErrors(controller.myWork),
);

router.get(
  "/:requestId",
  isAuthenticated,
  authorize("user", "volunteer", "admin"),
  validate(requestIdParamDto, "params"),
  catchAsyncErrors(controller.requestDetail),
);

export default router;
