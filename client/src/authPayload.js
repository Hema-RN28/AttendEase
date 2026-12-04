export function buildRegistrationPayload(form) {
  const common = {
    name: String(form.name || '').trim(),
    email: String(form.email || '').trim().toLowerCase(),
    password: form.password,
    role: form.role,
  };

  if (form.role === 'student') {
    return {
      ...common,
      studentId: String(form.studentId || '').trim().toUpperCase(),
      department: String(form.department || '').trim(),
      semester: Number(form.semester),
    };
  }

  return {
    ...common,
    ...(String(form.department || '').trim() ? { department: String(form.department).trim() } : {}),
    ...(String(form.facultyId || '').trim() ? { facultyId: String(form.facultyId).trim() } : {}),
  };
}
