"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, FilePenLine, History, UserPlus, UserRoundPlus } from "lucide-react";
import { PermissionGate, PERMISSIONS } from "@/features/auth";
import { getPeopleError, peopleApi, type PeopleApiError } from "../services/people-api";
import type { PersonDetail } from "../types";
import { formatDate, personDisplayName } from "../utils";
import { ClassificationsPanel } from "./classifications-panel";
import { ContactsPanel } from "./contacts-panel";
import { HouseholdPanel } from "./household-panel";
import {
  DefinitionList,
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
  Section,
  StatusBadge,
  primaryButtonClass,
  secondaryButtonClass,
} from "./people-ui";
import { ResidencyPanel } from "./residency-panel";
import { ResidencyAssessmentsPanel } from "./residency-assessments-panel";
import { StaffAccountProvisioningPanel } from "./staff-account-provisioning-panel";
import { PersonIdentityPanel } from "@/features/identity/components/PersonIdentityPanel";

export function PersonWorkspace({ personId }: { personId: string }) {
  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [error, setError] = useState<PeopleApiError | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setPerson(await peopleApi.getPerson(personId)); }
    catch (failure) { setError(getPeopleError(failure)); }
    finally { setLoading(false); }
  }, [personId]);
  useEffect(() => { void load(); }, [load]);

  if (loading) return <LoadingState label="Loading person workspace" />;
  if (error) return <ErrorState error={error} onRetry={() => void load()} />;
  if (!person) return null;

  const hasSensitiveProjection = person.addresses !== undefined;
  const activeResident = person.residentProfile?.status === "ACTIVE";
  return (
    <div>
      <PageHeader
        title={personDisplayName(person)}
        description={`Person record ${person.id}`}
        backHref="/people"
        actions={(
          <>
            {person.status === "ACTIVE" ? <PermissionGate permission={PERMISSIONS.PEOPLE_UPDATE}><Link href={`/people/${person.id}/edit`} className={secondaryButtonClass}><FilePenLine aria-hidden="true" className="mr-2 size-4" />Direct correction</Link></PermissionGate> : null}
            {person.status === "ACTIVE" && !activeResident ? <PermissionGate permission={PERMISSIONS.RESIDENT_REGISTRATION_CREATE}><Link href={`/people/${person.id}/resident-registration`} className={primaryButtonClass}><UserPlus aria-hidden="true" className="mr-2 size-4" />Register resident</Link></PermissionGate> : null}
            {person.status === "ACTIVE" && activeResident ? <PermissionGate permission={PERMISSIONS.RESIDENT_UPDATE_REQUEST_CREATE}><Link href={`/people/${person.id}/resident-update`} className={primaryButtonClass}><UserRoundPlus aria-hidden="true" className="mr-2 size-4" />Request update</Link></PermissionGate> : null}
          </>
        )}
      />

      {person.status === "MERGED" && person.mergedInto ? (
        <div className="mb-5"><Notice kind="warning" title="Merged alias record">This record is an alias. New work must use <Link className="font-semibold underline" href={`/people/${person.mergedInto.id}`}>{personDisplayName(person.mergedInto)}</Link>.</Notice></div>
      ) : null}
      {!hasSensitiveProjection ? (
        <div className="mb-5"><Notice kind="warning" title="Limited access">You do not have access to sensitive person details.</Notice></div>
      ) : null}

      <Section
        title="Overview"
        description="Core person identity and residency status."
        featured
        actions={<div className="flex flex-wrap gap-2"><PermissionGate permission={PERMISSIONS.PEOPLE_MERGE}><Link href={`/people/duplicates?sourcePersonId=${person.id}`} className={secondaryButtonClass}><ClipboardCheck aria-hidden="true" className="mr-2 size-4" />Review as duplicate</Link></PermissionGate><PermissionGate permission={PERMISSIONS.AUDIT_VIEW}><Link href={`/audit?subjectPersonId=${person.id}`} className={secondaryButtonClass}><History aria-hidden="true" className="mr-2 size-4" />Audit history</Link></PermissionGate></div>}
      >
        <div className="mb-5 flex flex-wrap gap-2"><StatusBadge status={person.status} />{person.residentProfile ? <StatusBadge status={`RESIDENT_${person.residentProfile.status}`} /> : null}</div>
        <DefinitionList highlighted items={[
          { label: "Legal first name", value: person.legalFirstName },
          { label: "Legal middle name", value: person.legalMiddleName },
          { label: "Legal last name", value: person.legalLastName },
          { label: "Suffix", value: person.legalSuffix },
          { label: "Unstructured name", value: person.unstructuredName },
          { label: "Birth date", value: person.birthDate === undefined ? "Restricted" : formatDate(person.birthDate) },
          { label: "Sex at birth", value: person.sexAtBirth === undefined ? "Restricted" : person.sexAtBirth?.replaceAll("_", " ") },
          { label: "Place of birth", value: person.placeOfBirth === undefined ? "Restricted" : person.placeOfBirth },
          { label: "Civil status", value: person.civilStatus === undefined ? "Restricted" : person.civilStatus },
          { label: "Citizenship", value: person.citizenship === undefined ? "Restricted" : person.citizenship },
          { label: "Resident number", value: person.residentProfile?.residentNumber },
          { label: "Last updated", value: formatDate(person.updatedAt) },
        ]} />
      </Section>

      {hasSensitiveProjection ? <ResidencyPanel person={person} onChanged={load} /> : null}
      {person.householdMemberships !== undefined ? <HouseholdPanel person={person} onChanged={load} /> : null}
      {!activeResident ? <PermissionGate permission={PERMISSIONS.RESIDENCY_ASSESSMENT_REVIEW}><ResidencyAssessmentsPanel personId={person.id} canAssess={person.status === "ACTIVE"} /></PermissionGate> : null}
      <PermissionGate permission={PERMISSIONS.PEOPLE_CONTACT_MANAGE}><ContactsPanel personId={person.id} /></PermissionGate>
      <PermissionGate permission={PERMISSIONS.CLASSIFICATION_ASSIGN}><ClassificationsPanel personId={person.id} /></PermissionGate>
      {person.status === "ACTIVE" ? <PermissionGate permission={PERMISSIONS.IDENTITY_VERIFICATION_REVIEW}><PersonIdentityPanel personId={person.id} /></PermissionGate> : null}
      {activeResident ? <PermissionGate permission={PERMISSIONS.IDENTITY_PROVISION_STAFF_ACCOUNT}><StaffAccountProvisioningPanel personId={person.id} /></PermissionGate> : null}
    </div>
  );
}
