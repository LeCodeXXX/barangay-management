import { z } from "zod";

export const intakeChannelSchema = z.enum(["APP", "WALK_IN", "STAFF_ASSISTED", "PHONE", "OTHER"]);
export type IntakeChannelValue = z.infer<typeof intakeChannelSchema>;

export interface TransactionIntakeContext {
  subjectPersonId: string;
  actorAccountId: string | null;
  channel: IntakeChannelValue;
  sourceLocation?: string;
  staffNotes?: string;
}

export interface CitizenCapabilityPolicy {
  supportedIntakeChannels: readonly IntakeChannelValue[];
  staffMayActForCitizen: boolean;
  requiresVerifiedResident: boolean;
  allowsNonResident: boolean;
  isPersonalExpression: boolean;
  isDeviceDependent: boolean;
}
