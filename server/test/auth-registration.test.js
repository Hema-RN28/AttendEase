import test from 'node:test';
import assert from 'node:assert/strict';
import { registrationSchema } from '../src/authValidation.js';
import { buildRegistrationPayload } from '../../client/src/authPayload.js';

test('faculty signup sends only common identity fields and passes backend validation', () => {
  const form = {
    name: 'Faculty Example', email: 'faculty@example.edu', password: 'SamplePass123!', role: 'faculty',
    studentId: '', department: '', semester: '', facultyId: '',
  };
  const payload = buildRegistrationPayload(form);

  assert.deepEqual(payload, {
    name: 'Faculty Example', email: 'faculty@example.edu', password: 'SamplePass123!', role: 'faculty',
  });
  assert.deepEqual(registrationSchema.parse(payload), payload);
});

test('faculty signup tolerates the former shared-form payload without weakening required student validation', () => {
  const legacyPayload = {
    name: 'Faculty Example', email: 'faculty@example.edu', password: 'SamplePass123!', role: 'faculty',
    studentId: '', department: '', semester: '',
  };
  const parsed = registrationSchema.parse(legacyPayload);
  assert.equal(parsed.role, 'faculty');
  assert.equal('studentId' in parsed, false);
  assert.equal('semester' in parsed, false);
  assert.equal(parsed.department, undefined);

  const studentMissingSemester = {
    name: 'Student Example', email: 'student@example.edu', password: 'SamplePass123!', role: 'student',
    studentId: '1AB23CS001', department: 'Computer Science',
  };
  const result = registrationSchema.safeParse(studentMissingSemester);
  assert.equal(result.success, false);
  assert.ok(result.error.issues.some(issue => issue.path.join('.') === 'semester'));
});

test('student signup includes normalized USN, department and semester', () => {
  const payload = buildRegistrationPayload({
    name: 'Student Example', email: ' STUDENT@EXAMPLE.EDU ', password: 'SamplePass123!', role: 'student',
    studentId: ' 1ab23cs001 ', department: ' Computer Science ', semester: '5', facultyId: '',
  });
  assert.deepEqual(payload, {
    name: 'Student Example', email: 'student@example.edu', password: 'SamplePass123!', role: 'student',
    studentId: '1AB23CS001', department: 'Computer Science', semester: 5,
  });
  assert.deepEqual(registrationSchema.parse(payload), payload);
});
