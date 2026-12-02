/**
 * Authoritative Government Workflow State Machines (`stateMachines.js`)
 * Prevents illegal backward transitions, arbitrary jumps, or unilateral bypasses.
 */

const SERVICE_REQUEST_TRANSITIONS = {
  SUBMITTED: new Set(["UNDER_VERIFICATION", "ACTION_REQUIRED", "APPROVED", "REJECTED"]),
  UNDER_VERIFICATION: new Set(["ACTION_REQUIRED", "APPROVED", "READY_FOR_PICKUP", "REJECTED"]),
  ACTION_REQUIRED: new Set(["UNDER_VERIFICATION", "APPROVED", "REJECTED"]),
  APPROVED: new Set(["READY_FOR_PICKUP", "COMPLETED", "REJECTED"]),
  READY_FOR_PICKUP: new Set(["COMPLETED"]),
  COMPLETED: new Set([]),
  REJECTED: new Set([]),
};

const APPOINTMENT_TRANSITIONS = {
  BOOKED: new Set(["CHECKED_IN", "IN_SERVICE", "COMPLETED", "CANCELLED", "NO_SHOW", "RESCHEDULED"]),
  CHECKED_IN: new Set(["IN_SERVICE", "COMPLETED", "NO_SHOW", "CANCELLED"]),
  IN_SERVICE: new Set(["COMPLETED", "CANCELLED"]),
  RESCHEDULED: new Set([]),
  COMPLETED: new Set([]),
  CANCELLED: new Set([]),
  NO_SHOW: new Set(["BOOKED"]),
};

const VACANCY_APP_TRANSITIONS = {
  SUBMITTED: new Set(["UNDER_SCREENING", "ELIGIBLE", "DISQUALIFIED", "SHORTLISTED", "NOT_SELECTED"]),
  UNDER_SCREENING: new Set(["ELIGIBLE", "DISQUALIFIED", "SHORTLISTED", "NOT_SELECTED"]),
  ELIGIBLE: new Set(["SHORTLISTED", "EXAM", "INTERVIEW_SCHEDULED", "DISQUALIFIED", "NOT_SELECTED"]),
  SHORTLISTED: new Set(["EXAM", "INTERVIEW_SCHEDULED", "OFFER_EXTENDED", "SELECTED", "NOT_SELECTED"]),
  EXAM: new Set(["INTERVIEW_SCHEDULED", "SHORTLISTED", "DISQUALIFIED", "NOT_SELECTED"]),
  INTERVIEW_SCHEDULED: new Set(["OFFER_EXTENDED", "SELECTED", "HIRED", "NOT_SELECTED"]),
  OFFER_EXTENDED: new Set(["SELECTED", "HIRED", "NOT_SELECTED"]),
  SELECTED: new Set(["HIRED", "NOT_SELECTED"]),
  HIRED: new Set([]),
  DISQUALIFIED: new Set([]),
  NOT_SELECTED: new Set([]),
};

const TENDER_STATUS_TRANSITIONS = {
  DRAFT: new Set(["PUBLISHED", "OPEN", "CANCELLED"]),
  PUBLISHED: new Set(["OPEN", "CLOSED", "UNDER_EVALUATION", "CANCELLED"]),
  OPEN: new Set(["CLOSED", "UNDER_EVALUATION", "CANCELLED"]),
  CLOSED: new Set(["UNDER_EVALUATION", "CANCELLED"]),
  UNDER_EVALUATION: new Set(["AWARDED", "CANCELLED"]),
  AWARDED: new Set([]),
  CANCELLED: new Set([]),
};

const BID_SUBMISSION_TRANSITIONS = {
  SUBMITTED: new Set(["UNDER_EVALUATION", "TECHNICAL_QUALIFIED", "DISQUALIFIED"]),
  UNDER_EVALUATION: new Set(["TECHNICAL_QUALIFIED", "SHORTLISTED", "DISQUALIFIED", "NOT_SELECTED"]),
  TECHNICAL_QUALIFIED: new Set(["SHORTLISTED", "AWARDED", "NOT_SELECTED", "DISQUALIFIED"]),
  SHORTLISTED: new Set(["AWARDED", "NOT_SELECTED", "DISQUALIFIED"]),
  AWARDED: new Set([]),
  NOT_SELECTED: new Set([]),
  DISQUALIFIED: new Set([]),
};

const FEEDBACK_TRANSITIONS = {
  NEW: new Set(["UNDER_REVIEW", "RESPONDED", "CLOSED"]),
  UNDER_REVIEW: new Set(["RESPONDED", "CLOSED"]),
  RESPONDED: new Set(["CLOSED", "UNDER_REVIEW"]),
  CLOSED: new Set([]),
};

function canTransition(transitionMap, currentStatus, nextStatus) {
  if (!currentStatus || !nextStatus) return false;
  if (currentStatus === nextStatus) return true;
  const allowed = transitionMap[currentStatus];
  if (!allowed) return false;
  return allowed.has(nextStatus);
}

function assertValidTransition(transitionMap, currentStatus, nextStatus, entityLabel = "record") {
  if (!canTransition(transitionMap, currentStatus, nextStatus)) {
    const allowedList = [...(transitionMap[currentStatus] || [])];
    const err = new Error(
      `Invalid ${entityLabel} status transition from "${currentStatus}" to "${nextStatus}".` +
        (allowedList.length ? ` Allowed next states: ${allowedList.join(", ")}.` : " Record is in a terminal state."),
    );
    err.statusCode = 409;
    throw err;
  }
}

module.exports = {
  SERVICE_REQUEST_TRANSITIONS,
  APPOINTMENT_TRANSITIONS,
  VACANCY_APP_TRANSITIONS,
  TENDER_STATUS_TRANSITIONS,
  BID_SUBMISSION_TRANSITIONS,
  FEEDBACK_TRANSITIONS,
  canTransition,
  assertValidTransition,
};
