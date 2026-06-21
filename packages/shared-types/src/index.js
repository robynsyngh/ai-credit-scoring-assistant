"use strict";
/**
 * Shared domain types used across the backend, frontend, and scoring-rules
 * packages. Keeping a single source of truth prevents drift between the API
 * contract and the UI.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.FOUR_FIFTHS_RATIO = exports.FAIRNESS_MIN_SEGMENT_SIZE = exports.RISK_THRESHOLDS = void 0;
exports.RISK_THRESHOLDS = {
    LOW_RISK: 80,
    MEDIUM_RISK: 60,
    MANUAL_REVIEW: 40,
};
/** Minimum applicants per segment before a fairness comparison is meaningful. */
exports.FAIRNESS_MIN_SEGMENT_SIZE = 3;
/** Four-fifths (80%) rule ratio used to flag potential disparate impact. */
exports.FOUR_FIFTHS_RATIO = 0.8;
//# sourceMappingURL=index.js.map