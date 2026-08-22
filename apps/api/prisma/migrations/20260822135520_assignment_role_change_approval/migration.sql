-- Removing an assignment role can increase authority when that role contains
-- explicit denies, so revocation follows the same separate-approval workflow.
ALTER TYPE "AccessControlChangeType" ADD VALUE IF NOT EXISTS 'ASSIGNMENT_ROLE_REVOKE';
