import { strToU8, zipSync } from 'fflate';

const DOCTYPE = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE HealthData [
<!ELEMENT HealthData (ExportDate,Me,(Record|Workout)*)>
<!ATTLIST HealthData locale CDATA #REQUIRED>
]>
<HealthData locale="en_US">
 <ExportDate value="2026-12-12 08:00:00 -0500"/>
 <Me HKCharacteristicTypeIdentifierDateOfBirth=""/>
`;

export function rec(type: string, source: string, unit: string | null, value: string, start: string, end = start): string {
  const u = unit === null ? '' : ` unit="${unit}"`;
  return ` <Record type="${type}" sourceName="${source}" sourceVersion="1"${u} creationDate="${end}" startDate="${start}" endDate="${end}" value="${value}"/>\n`;
}

export function workout(source: string, minutes: number, start: string): string {
  return ` <Workout workoutActivityType="HKWorkoutActivityTypeWalking" duration="${minutes}" durationUnit="min" sourceName="${source}" sourceVersion="1" creationDate="${start}" startDate="${start}" endDate="${start}">\n  <WorkoutStatistics type="HKQuantityTypeIdentifierStepCount" startDate="${start}" endDate="${start}" sum="100" unit="count"/>\n </Workout>\n`;
}

export function exportXml(body: string): string {
  return DOCTYPE + body + '</HealthData>\n';
}

export function exportZip(xml: string): Uint8Array {
  return zipSync({
    'apple_health_export/export.xml': strToU8(xml),
    'apple_health_export/export_cda.xml': strToU8('<ClinicalDocument/>'),
  });
}
