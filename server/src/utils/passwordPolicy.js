/**
 * ============================================================================
 * PASSWORD COMPLEXITY POLICY VALIDATOR (`passwordPolicy.js`)
 * ============================================================================
 * Enforces enterprise-grade password complexity standards for government administrators.
 */

function validatePasswordPolicy(password) {
  if (typeof password !== "string") {
    return {
      isValid: false,
      message: "Password must be a valid text string.",
    };
  }

  if (password.length < 8) {
    return {
      isValid: false,
      message: "Password must be at least 8 characters long.",
    };
  }

  if (password.length > 128) {
    return {
      isValid: false,
      message: "Password must not exceed 128 characters.",
    };
  }

  if (!/[A-Z]/.test(password)) {
    return {
      isValid: false,
      message: "Password must contain at least one uppercase letter (A-Z).",
    };
  }

  if (!/[a-z]/.test(password)) {
    return {
      isValid: false,
      message: "Password must contain at least one lowercase letter (a-z).",
    };
  }

  if (!/[0-9]/.test(password)) {
    return {
      isValid: false,
      message: "Password must contain at least one number (0-9).",
    };
  }

  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(password)) {
    return {
      isValid: false,
      message:
        "Password must contain at least one special symbol (e.g. !@#$%^&*).",
    };
  }

  return { isValid: true };
}

module.exports = {
  validatePasswordPolicy,
};
