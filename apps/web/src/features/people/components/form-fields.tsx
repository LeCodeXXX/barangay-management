import type { Address, HouseholdRelationship } from "../types";
import { optionalText } from "../utils";
import { inputClass, labelClass } from "./people-ui";

export function AddressFields({ prefix = "", verified = true }: { prefix?: string; verified?: boolean }) {
  const name = (field: string) => `${prefix}${field}`;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field name={name("unitOrHouseNumber")} label="House / unit number" maxLength={80} />
      <Field name={name("buildingName")} label="Building name" maxLength={120} />
      <Field name={name("street")} label="Street" maxLength={150} />
      <Field name={name("sitio")} label="Sitio" maxLength={100} />
      <Field name={name("purok")} label="Purok" maxLength={100} required />
      <Field name={name("postalCode")} label="Postal code" maxLength={10} />
      <Field name={name("barangayPsgcCode")} label="Barangay PSGC code" pattern="[0-9]{10}" hint="10 digits" required />
      {verified ? (
        <>
          <Field name={name("cityMunicipalityPsgcCode")} label="City / municipality PSGC code" pattern="[0-9]{10}" hint="10 digits" required />
          <Field name={name("provincePsgcCode")} label="Province PSGC code" pattern="[0-9]{10}" hint="10 digits" required />
          <Field name={name("regionPsgcCode")} label="Region PSGC code" pattern="[0-9]{10}" hint="10 digits" required />
        </>
      ) : null}
      <label className="sm:col-span-2">
        <span className={labelClass}>Additional directions</span>
        <textarea className={inputClass} name={name("additionalDirections")} maxLength={500} rows={2} />
      </label>
    </div>
  );
}

function Field({ name, label, maxLength, pattern, hint, required }: {
  name: string; label: string; maxLength?: number; pattern?: string; hint?: string; required?: boolean;
}) {
  return (
    <label>
      <span className={labelClass}>{label}{required ? <span className="text-red-700"> *</span> : null}</span>
      <input className={inputClass} name={name} maxLength={maxLength} pattern={pattern} required={required} />
      {hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function addressFromForm(form: FormData, prefix = ""): Address {
  const value = (field: string) => optionalText(form, `${prefix}${field}`);
  return {
    unitOrHouseNumber: value("unitOrHouseNumber"),
    buildingName: value("buildingName"),
    street: value("street"),
    sitio: value("sitio"),
    purok: value("purok"),
    barangayPsgcCode: value("barangayPsgcCode"),
    cityMunicipalityPsgcCode: value("cityMunicipalityPsgcCode"),
    provincePsgcCode: value("provincePsgcCode"),
    regionPsgcCode: value("regionPsgcCode"),
    postalCode: value("postalCode"),
    additionalDirections: value("additionalDirections"),
  };
}

export const householdRelationships: HouseholdRelationship[] = [
  "HEAD", "SPOUSE", "CHILD", "PARENT", "SIBLING", "GRANDPARENT", "GRANDCHILD", "RELATIVE", "NON_RELATIVE", "OTHER",
];

export function RelationshipSelect({ name = "relationship", includeHead = true, required = true, defaultValue = "" }: {
  name?: string; includeHead?: boolean; required?: boolean; defaultValue?: HouseholdRelationship | "";
}) {
  return (
    <select className={inputClass} name={name} required={required} defaultValue={defaultValue}>
      <option value="">Select relationship</option>
      {householdRelationships.filter((item) => includeHead || item !== "HEAD").map((item) => (
        <option value={item} key={item}>{item.replaceAll("_", " ")}</option>
      ))}
    </select>
  );
}

