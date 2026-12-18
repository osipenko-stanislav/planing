import { z } from 'zod';

export const candidateStatuses = ['Новый','Оформление удалено','В работе у команды ЦУ','Холд','Оформление отменено','Оффер принят','Обучение','Медосмотр','Ожидание прохождения медосмотра','В работе у команды Т','Предотмена оформления','Получение документов','Документы переданы','Трудоустройство','Уточнение','Подписание','Оформлен'] as const;
export const employeeStatuses = ['Оформлен'] as const;
export const hireStatuses = ['Создан', ...candidateStatuses] as const;
export const roles = ['Лид курса', 'Автор курса', 'Лектор', 'Семинарист', 'Ассистент'] as const;
export const questionnaireOptions = ['—', 'Направлена', 'Заполнена'] as const;
export const scheduleOptions = ['Не заходили', 'На уточнении', 'Учтены'] as const;
export const historyOptions = ['Новый', 'Сотрудничал на этом курсе', 'Сотрудничал в другой роли/на другом курсе'] as const;
export const basePositionTypes = ['Переоформление','Самопоиск','Новый найм','Оформлен'] as const;
export const positionTypes = ['Переоформление','Самопоиск','Новый найм','Оформлен','Переоформление (ДС)','Новый найм (иностранный гражданин)'] as const;
export const employmentTypes = ['ТД', 'ГПД'] as const;
export const occupiesVacancy = (status: string) => !['Оформление удалено', 'Оформление отменено', 'Предотмена оформления'].includes(status);
export const isEmployee = (status: string) => employeeStatuses.some(s => s === status);
const optionalUrl = z.string().refine(v => !v || /^https?:\/\//i.test(v) && URL.canParse(v), 'Введи ссылку в формате https://example.com');
const optionalEmail = z.string().refine(v => !v || z.email().safeParse(v).success, 'Введи почту в формате name@example.com');
export const personSchema = z.object({
  name: z.string().trim(),
  employeeId: z.string(),
  status: z.enum(hireStatuses),
  positionType: z.string().refine(v => [...positionTypes, ...basePositionTypes].includes(v as never), 'Выбери тип оформления'), employmentType: z.string(), masterId: z.string(),
  candyUrl: optionalUrl,
  jiraUrl: optionalUrl,
  tworkUrl: optionalUrl,
  employmentCondition: z.string(),
  passUrl: optionalUrl,
  coordinatorId: z.string(),
  online: z.boolean(), offline: z.boolean(),
  questionnaire: z.enum(questionnaireOptions), notes: z.string(),
  startDate: z.string().refine(v => !v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))) || (/^\d{2}\.\d{2}\.\d{4}$/.test(v) && !Number.isNaN(Date.parse(v.split('.').reverse().join('-')))), 'Укажи корректную дату'),
  pairs: z.string().refine(v => !v || /^\d+$/.test(v), 'Введи целое неотрицательное число'),
  schedule: z.enum(scheduleOptions), history: z.enum(historyOptions), comment: z.string(),
  telegram: z.string().refine(v => !v || /^@[a-zA-Z0-9_]+$/.test(v), 'Введи Telegram в формате @username'),
  email: optionalEmail, universityEmail: optionalEmail,
}).superRefine((v, ctx) => {
  if (v.positionType === 'Оформлен' && !v.employeeId) ctx.addIssue({ code: 'custom', path: ['employeeId'], message: 'Выбери сотрудника' });
  const manual = ['Переоформление (ДС)', 'Новый найм (иностранный гражданин)'].includes(v.positionType);
  if (manual && !v.tworkUrl) ctx.addIssue({code:'custom',path:['tworkUrl'],message:'Укажи запрос в T-work'});
  if (!manual && v.positionType !== 'Оформлен' && !v.jiraUrl) ctx.addIssue({ code: 'custom', path: ['jiraUrl'], message: 'Укажи Jira-таску' });
  if (v.positionType !== 'Оформлен' && !manual && !v.candyUrl) ctx.addIssue({ code: 'custom', path: ['candyUrl'], message: 'Укажи карточку кандидата в Candy' });
});
export type PersonFields = z.infer<typeof personSchema>;
export type Person = PersonFields & { id: string; contactsNew: boolean; profile?: { active: boolean; title: string; contract: string; from: string; to: string; negotiator: string } };
export type Role = typeof roles[number];
export type DirectoryPerson = { id: string; name: string; email: string; employmentType?: typeof employmentTypes[number] };
export type Direction = { id: string; name: string; team: Record<string, string> };
export type Course = { id: string; lmsId?: string; directionIds: string[]; name: string; year: string; semester: string; levels: string[]; intake: string; launch: string; groups: number; lectures: number; seminars: number; plan: Record<Role, number> };
export type Assignment = { id: string; personId: string | null; details?: Partial<PersonFields>; pay?: string; courseId: string; role: Role; positionType?: typeof positionTypes[number] };
export type Database = { version: 1; directions: Direction[]; courses: Course[]; people: Person[]; assignments: Assignment[]; directory: DirectoryPerson[] };
export const emptyPerson: PersonFields = { name: '', employeeId: '', status: 'Создан', positionType: 'Новый найм', employmentType: '', masterId: '', candyUrl: '', jiraUrl: '', tworkUrl: '', employmentCondition: '', passUrl: '', coordinatorId: '', online: false, offline: false, questionnaire: '—', notes: '', startDate: '', pairs: '', schedule: 'Не заходили', history: 'Новый', comment: '', telegram: '', email: '', universityEmail: '' };
export type StaffingFilters = { positionTypes?: string[]; employmentTypes?: string[]; roles?: string[] };
export function assignedPerson(db: Database, a: Assignment) {
  const person = db.people.find(p => p.id === a.personId);
  if (!person) return undefined;
  return { ...person, ...a.details, positionType: a.positionType || person.positionType };
}

export function currentPositions(db: Database, courseId: string) {
  return db.assignments.filter(a => a.courseId === courseId && occupiesVacancy(assignedPerson(db, a)?.status || ''));
}

// Older saves may contain both an empty person and an assignment for the same vacancy.
export function reconcilePositions(db: Database): Database {
  const placeholders = new Set(db.people.filter(p => !p.profile && Object.keys(emptyPerson).every(key =>
    key === 'positionType' || p[key as keyof PersonFields] === emptyPerson[key as keyof PersonFields])).map(p => p.id));
  const people = db.people.filter(p => !placeholders.has(p.id));
  const assignments = db.assignments.map(a => {
    if (!a.personId || !placeholders.has(a.personId)) return a;
    const original = db.people.find(p => p.id === a.personId);
    return { ...a, personId: null, positionType: a.positionType || original?.positionType as Assignment['positionType'] };
  });
  const next = { ...db, people, assignments };
  const removed = new Set<string>();
  const courses = db.courses.map(course => {
    const positions = currentPositions(next, course.id);
    const plan = { ...course.plan };
    for (const role of roles) {
      const group = positions.filter(a => a.role === role);
      const empty = group.filter(a => !a.personId);
      // Preserve real assignments even in legacy saves with an overfilled plan.
      const filled = group.length - empty.length;
      plan[role] = Math.max(plan[role], filled);
      empty.slice(plan[role] - filled).forEach(a => removed.add(a.id));
      for (let i = group.length; i < plan[role]; i++) {
        assignments.push({ id: `slot-${course.id}-${roles.indexOf(role)}-${i}-${assignments.length}`, courseId: course.id, role, personId: null, positionType: 'Новый найм' });
      }
    }
    return { ...course, plan };
  });
  return { ...next, courses, assignments: assignments.filter(a => !removed.has(a.id)) };
}

export function staffingRows(db: Database, courseIds: string[], filters: StaffingFilters = {}) {
  return db.courses.filter(c => courseIds.includes(c.id)).flatMap(course =>
    currentPositions(db, course.id).map(assignment => ({ course, assignment, person: assignedPerson(db, assignment) }))
  ).filter(({assignment, person}) =>
    (!filters.roles?.length || filters.roles.includes(assignment.role)) &&
    (!filters.positionTypes?.length || filters.positionTypes.includes(assignment.positionType || person?.positionType || '')) &&
    (!filters.employmentTypes?.length || filters.employmentTypes.includes(person?.employmentType || '')));
}

export function staffing(db: Database, courseIds: string[], filters: StaffingFilters = {}) {
  const rows = staffingRows(db, courseIds, filters);
  const employees = rows.filter(r => r.person && isEmployee(r.person.status)).length;
  const open = rows.filter(r => !r.person).length;
  const plan = rows.length;
  return { employees, candidates: plan - employees - open, plan, open, percent: plan ? Math.round(employees / plan * 100) : 0 };
}
