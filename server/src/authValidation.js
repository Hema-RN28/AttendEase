import { z } from 'zod';

const semesterNumber = z.coerce.number().int().min(1).max(8);
const registrationBase = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().email().max(160),
  password: z.string().min(8).max(100),
});
const optionalDepartment = z.preprocess(
  value => typeof value === 'string' && !value.trim() ? undefined : value,
  z.string().trim().min(2).max(80).optional()
);

const studentRegistration = registrationBase.extend({
  role: z.literal('student'),
  studentId: z.string().trim().min(1).max(40),
  department: z.string().trim().min(2).max(80),
  semester: semesterNumber,
});

const facultyRegistration = registrationBase.extend({
  role: z.literal('faculty'),
  facultyId: z.string().trim().max(40).optional(),
  department: optionalDepartment,
});

export const registrationSchema = z.preprocess(
  value => value && typeof value === 'object' && !Array.isArray(value) && value.role === undefined
    ? { ...value, role: 'student' }
    : value,
  z.discriminatedUnion('role', [studentRegistration, facultyRegistration])
);

