import assert from "node:assert/strict";
import test from "node:test";
import type { OfficialAssignmentStatus } from "@prisma/client";
import type { AuditService } from "../src/modules/audit/audit.service.js";
import type { AccessControlRepository } from "../src/modules/access-control/access-control.repository.js";
import { AccessControlService } from "../src/modules/access-control/access-control.service.js";

test("separates current assignments from assignment history", async () => {
  const requestedStatusGroups: OfficialAssignmentStatus[][] = [];
  const repository = {
    listAssignments: async (_page: number, _pageSize: number, statuses: OfficialAssignmentStatus[]) => {
      requestedStatusGroups.push(statuses);
      return [{
        id: "assignment-1",
        status: statuses.includes("REVOKED") ? "REVOKED" : "ACTIVE",
        startAt: new Date("2099-09-01T00:00:00.000Z"),
      }];
    },
    prisma: {
      officialAssignment: {
        count: async () => 1,
      },
    },
  } as unknown as AccessControlRepository;
  const service = new AccessControlService(repository, {} as AuditService);

  const current = await service.listAssignments(1, 25, "current");
  const history = await service.listAssignments(1, 25, "history");

  assert.deepEqual(requestedStatusGroups, [
    ["PENDING", "ACTIVE", "SUSPENDED"],
    ["ENDED", "EXPIRED", "REVOKED"],
  ]);
  assert.equal(current.items[0]?.effectiveStatus, "SCHEDULED");
  assert.equal(history.items[0]?.effectiveStatus, "REVOKED");
});
