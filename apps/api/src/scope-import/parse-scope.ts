import { type PropertySeed, propertySeedSchema, slugify } from '@wfm/shared';

/** Marks the start of a department page in WFM scope documents. */
const DEPARTMENT_MARKER = /^scope of work$/i;
const LETTERHEAD = /^wfm\s*\|\s*facilities management$/i;
/** Area headings look like "A.  Main Entrance Area(s)". */
const AREA_HEADING = /^([A-Z])\.\s+(.+)$/;
const SCHEDULING_NOTE = /^scheduling and prioritization\s*/i;

export type ScopeParseWarning = Readonly<{ line: number; message: string }>;

export type ScopeParseResult = Readonly<{
  seed: PropertySeed;
  warnings: readonly ScopeParseWarning[];
}>;

function collapseWhitespace(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/\s+([;,.])/g, '$1')
    .trim();
}

/** Returns `base`, or `base-2`, `base-3`… if `base` is already taken. */
function uniqueId(base: string, taken: Set<string>): string {
  let candidate = base;
  for (let n = 2; taken.has(candidate); n += 1) {
    candidate = `${base}-${n}`;
  }
  taken.add(candidate);
  return candidate;
}

/**
 * Turns the plain text of a WFM scope-of-work document into structured seed data.
 *
 * Expected shape, repeated per department:
 *   WFM | FACILITIES MANAGEMENT
 *   SCOPE OF WORK
 *   <Department name>
 *   A.  <Area name>
 *   <task line>…
 *
 * Contract wording is preserved; only whitespace is normalised. Anything that does
 * not fit the shape is reported as a warning rather than silently dropped.
 */
export function parseScopeText(text: string, propertyName: string): ScopeParseResult {
  const propertyId = slugify(propertyName);
  const warnings: ScopeParseWarning[] = [];
  const departments: PropertySeed['departments'] = [];
  const areas: PropertySeed['areas'] = [];
  const takenIds = new Set<string>();
  let schedulingNote: string | null = null;

  let expectDepartmentName = false;
  let department: PropertySeed['departments'][number] | undefined;
  let area: PropertySeed['areas'][number] | undefined;

  const lines = text.split(/\r?\n/);
  lines.forEach((raw, index) => {
    const lineNumber = index + 1;
    const line = collapseWhitespace(raw);
    if (line === '' || LETTERHEAD.test(line)) return;

    if (DEPARTMENT_MARKER.test(line)) {
      expectDepartmentName = true;
      return;
    }

    if (expectDepartmentName) {
      expectDepartmentName = false;
      department = {
        id: uniqueId(`${propertyId}-${slugify(line)}`, takenIds),
        propertyId,
        name: line,
        order: departments.length,
      };
      departments.push(department);
      area = undefined;
      return;
    }

    if (SCHEDULING_NOTE.test(line)) {
      schedulingNote = line.replace(SCHEDULING_NOTE, '').trim() || null;
      area = undefined;
      return;
    }

    if (!department) {
      warnings.push({ line: lineNumber, message: `Text before the first department: "${line}"` });
      return;
    }

    const heading = AREA_HEADING.exec(line);
    if (heading) {
      const [, code = '', name = ''] = heading;
      const siblings = areas.filter((a) => a.departmentId === department?.id);
      if (siblings.some((a) => a.code === code)) {
        warnings.push({
          line: lineNumber,
          message: `Area letter "${code}" is used more than once in ${department.name}`,
        });
      }
      area = {
        id: uniqueId(`${department.id}-${slugify(name)}`, takenIds),
        departmentId: department.id,
        propertyId,
        code,
        name,
        order: siblings.length,
        scopeLines: [],
        manualStatus: 'none',
      };
      areas.push(area);
      return;
    }

    if (!area) {
      warnings.push({
        line: lineNumber,
        message: `Task with no area in ${department.name}: "${line}"`,
      });
      return;
    }

    area.scopeLines.push({
      id: `${area.id}-l${area.scopeLines.length + 1}`,
      order: area.scopeLines.length,
      text: line,
      textEs: null,
    });
  });

  for (const a of areas) {
    if (a.scopeLines.length === 0) {
      warnings.push({ line: 0, message: `Area "${a.name}" has no tasks` });
    }
  }

  const seed = propertySeedSchema.parse({
    property: { id: propertyId, name: propertyName, schedulingNote },
    departments,
    areas,
  });
  return { seed, warnings };
}
