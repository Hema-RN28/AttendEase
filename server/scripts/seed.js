import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { User, Subject, Session, Attendance, Notification, Activity } from '../src/models.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(scriptDir, '..');
const credentialsPath = path.join(scriptDir, 'demo-credentials.local.json');
dotenv.config({ path: path.join(serverDir, '.env') });

const students = [
  { name: 'Alex Johnson', email: 'alex.johnson@example.edu', studentId: 'DEMO-STU-001', target: 92 },
  { name: 'Rahul Sharma', email: 'rahul.sharma@example.edu', studentId: 'DEMO-STU-002', target: 85 },
  { name: 'Priya Reddy', email: 'priya.reddy@example.edu', studentId: 'DEMO-STU-003', target: 78 },
  { name: 'Ananya Singh', email: 'ananya.singh@example.edu', studentId: 'DEMO-STU-004', target: 72 },
  { name: 'Arjun Kumar', email: 'arjun.kumar@example.edu', studentId: 'DEMO-STU-005', target: 68 },
  { name: 'Sneha Patel', email: 'sneha.patel@example.edu', studentId: 'DEMO-STU-006', target: 95 },
  { name: 'Karan Mehta', email: 'karan.mehta@example.edu', studentId: 'DEMO-STU-007', target: 61 },
  { name: 'Meera Nair', email: 'meera.nair@example.edu', studentId: 'DEMO-STU-008', target: 82 },
  { name: 'Rohan Verma', email: 'rohan.verma@example.edu', studentId: 'DEMO-STU-009', target: 74 },
  { name: 'Diya Shah', email: 'diya.shah@example.edu', studentId: 'DEMO-STU-010', target: 55 },
];

const faculty = [
  { name: 'Maya Chen', email: 'maya.chen@example.edu', facultyId: 'DEMO-FAC-001' },
  { name: 'Daniel Kim', email: 'daniel.kim@example.edu', facultyId: 'DEMO-FAC-002' },
];

const subjectSpecs = [
  { name: 'Python Programming', code: 'DEMO-PY101', faculty: 0, day: 'Tuesday', time: '09:00', room: 'CS-204' },
  { name: 'Data Structures and Algorithms', code: 'DEMO-DSA201', faculty: 1, day: 'Thursday', time: '10:30', room: 'CS-310' },
  { name: 'Database Management Systems', code: 'DEMO-DBMS301', faculty: 0, day: 'Tuesday', time: '13:30', room: 'CS-206' },
  { name: 'Machine Learning', code: 'DEMO-ML401', faculty: 1, day: 'Thursday', time: '14:00', room: 'AI-105' },
  { name: 'Generative AI Applications', code: 'DEMO-GAI501', faculty: 0, day: 'Tuesday', time: '15:30', room: 'AI-108' },
];

function assertLocalDevelopmentDatabase(uri) {
  if (!uri) throw new Error('MONGODB_URI is not configured in the environment or server/.env.');
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed because NODE_ENV is production.');
  let parsed;
  try { parsed = new URL(uri); } catch { throw new Error('MONGODB_URI must be a valid MongoDB URI.'); }
  const localHosts = new Set(['localhost', '127.0.0.1', '::1']);
  if (!['mongodb:', 'mongodb+srv:'].includes(parsed.protocol) || !localHosts.has(parsed.hostname.toLowerCase())) {
    throw new Error('Refusing to seed a non-local database. MONGODB_URI must point to localhost, 127.0.0.1, or ::1.');
  }
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, '').split('/')[0] || '');
  if (!database || /(^|[-_])(prod|production|live)([-_]|$)/i.test(database)) {
    throw new Error('Refusing to seed: the local database name is missing or appears to be production.');
  }
  return { database, host: parsed.hostname };
}

async function loadOrCreateDemoPassword() {
  try {
    const saved = JSON.parse(await fs.readFile(credentialsPath, 'utf8'));
    if (typeof saved.password === 'string' && saved.password.length >= 24) return saved;
    throw new Error('The local demo credentials file does not contain a valid password.');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const credentials = { password: crypto.randomBytes(24).toString('base64url'), roles: {} };
    await fs.writeFile(credentialsPath, `${JSON.stringify(credentials, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
    return credentials;
  }
}

function semesterDates() {
  const candidates = [];
  for (let day = new Date(Date.UTC(2026, 7, 4)); day <= new Date(Date.UTC(2026, 10, 17)); day.setUTCDate(day.getUTCDate() + 1)) {
    if (day.getUTCDay() === 2 || day.getUTCDay() === 4) candidates.push(new Date(day));
  }
  const count = 25;
  return Array.from({ length: count }, (_, index) => {
    const candidateIndex = Math.floor(index * (candidates.length - 1) / (count - 1));
    const date = candidates[candidateIndex];
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 10));
  });
}

async function upsertAccount(spec, role, passwordHash) {
  const existing = await User.findOne({ email: spec.email }).select('+password');
  const fields = {
    name: spec.name, email: spec.email, role, department: 'Computer Science', semester: 5, active: true,
    ...(role === 'student' ? { studentId: spec.studentId } : { facultyId: spec.facultyId }),
  };
  if (!existing) {
    const user = await User.create({ ...fields, password: passwordHash });
    return { user, action: 'created' };
  }
  Object.assign(existing, fields);
  if (!await bcrypt.compare(demoPassword, existing.password)) existing.password = passwordHash;
  const changed = existing.isModified();
  if (changed) await existing.save();
  return { user: existing, action: changed ? 'updated' : 'unchanged' };
}

async function upsertActivity(key, actor, action, target, details, createdAt) {
  const existing = await Activity.findOne({ 'details.demoSeedKey': key });
  const values = { actor, action, target, details: { ...details, demoSeedKey: key }, createdAt };
  if (!existing) {
    await Activity.create(values);
    return 'created';
  }
  existing.set(values);
  if (existing.isModified()) {
    await existing.save();
    return 'updated';
  }
  return 'unchanged';
}

let demoPassword = '';
const counts = { accountsCreated: 0, accountsUpdated: 0, accountsUnchanged: 0, subjectsCreated: 0, subjectsUpdated: 0, subjectsUnchanged: 0, sessionsCreated: 0, sessionsUpdated: 0, sessionsUnchanged: 0, attendanceInserted: 0, attendanceUpdated: 0, notificationsCreated: 0, notificationsUpdated: 0, notificationsUnchanged: 0, activitiesCreated: 0, activitiesUpdated: 0, activitiesUnchanged: 0 };

async function seed() {
  const target = assertLocalDevelopmentDatabase(process.env.MONGODB_URI);
  const credentials = await loadOrCreateDemoPassword();
  demoPassword = credentials.password;
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`Connected to local development database ${target.database} on ${target.host}.`);

  const admin = await User.findOne({ role: 'admin' });
  if (!admin) throw new Error('No existing admin account was found. Start the API once with its configured ADMIN_EMAIL and ADMIN_PASSWORD, then rerun the seed.');
  const passwordHash = await bcrypt.hash(demoPassword, 12);

  const facultyUsers = [];
  for (const spec of faculty) {
    const result = await upsertAccount(spec, 'faculty', passwordHash);
    facultyUsers.push(result.user);
    counts[`accounts${result.action[0].toUpperCase()}${result.action.slice(1)}`]++;
  }

  const studentUsers = [];
  for (const spec of students) {
    const result = await upsertAccount(spec, 'student', passwordHash);
    studentUsers.push(result.user);
    counts[`accounts${result.action[0].toUpperCase()}${result.action.slice(1)}`]++;
  }

  const subjectDocs = [];
  for (const spec of subjectSpecs) {
    const fields = {
      name: spec.name, code: spec.code, department: 'Computer Science', semester: 5, threshold: 75,
      faculty: facultyUsers[spec.faculty]._id, students: studentUsers.map(student => student._id),
      schedule: { day: spec.day, time: spec.time, room: spec.room },
    };
    const existing = await Subject.findOne({ code: spec.code });
    if (!existing) {
      subjectDocs.push(await Subject.create(fields));
      counts.subjectsCreated++;
    } else {
      existing.set(fields);
      if (existing.isModified()) { await existing.save(); counts.subjectsUpdated++; }
      else counts.subjectsUnchanged++;
      subjectDocs.push(existing);
    }
  }

  for (let index = 0; index < facultyUsers.length; index++) {
    const assigned = subjectDocs.filter((_, subjectIndex) => subjectSpecs[subjectIndex].faculty === index).map(subject => subject._id);
    await User.updateOne({ _id: facultyUsers[index]._id }, { $set: { subjects: assigned } });
  }
  for (const student of studentUsers) await User.updateOne({ _id: student._id }, { $set: { subjects: subjectDocs.map(subject => subject._id) } });

  const dates = semesterDates();
  const sessionDocs = [];
  for (let subjectIndex = 0; subjectIndex < subjectDocs.length; subjectIndex++) {
    const spec = subjectSpecs[subjectIndex];
    const subject = subjectDocs[subjectIndex];
    for (let sessionIndex = 0; sessionIndex < dates.length; sessionIndex++) {
      const date = dates[sessionIndex];
      const title = `AttendEase demo class ${String(sessionIndex + 1).padStart(2, '0')}`;
      const fields = { subject: subject._id, date, title, faculty: facultyUsers[spec.faculty]._id };
      let session = await Session.findOne({ subject: subject._id, date, title });
      if (!session) { session = await Session.create(fields); counts.sessionsCreated++; }
      else { session.set(fields); if (session.isModified()) { await session.save(); counts.sessionsUpdated++; } else counts.sessionsUnchanged++; }
      sessionDocs.push({ session, subject, spec, subjectIndex, sessionIndex });
    }
  }

  await Attendance.init();
  const existingAttendance = await Attendance.find({ session: { $in: sessionDocs.map(item => item.session._id) } }).select('session subject student status markedBy').lean();
  const existingAttendanceByKey = new Map(existingAttendance.map(row => [`${row.session}:${row.student}`, row]));
  const absenceIndexes = new Map();
  const attendanceOps = [];
  const presentCountsByStudent = [];
  for (let studentIndex = 0; studentIndex < students.length; studentIndex++) {
    const spec = students[studentIndex];
    const desiredCounts = subjectDocs.map((_, subjectIndex) => {
      const offset = [-8, -4, 0, 4, 8][(subjectIndex + studentIndex * 2) % 5];
      return Math.max(0, Math.min(dates.length, (spec.target + offset) * dates.length / 100));
    });
    const presentCounts = desiredCounts.map(Math.floor);
    let remaining = Math.round(spec.target * dates.length * subjectDocs.length / 100) - presentCounts.reduce((sum, count) => sum + count, 0);
    const priority = desiredCounts.map((value, subjectIndex) => ({ subjectIndex, remainder: value - Math.floor(value), tieBreak: (subjectIndex - studentIndex + subjectDocs.length) % subjectDocs.length })).sort((a, b) => b.remainder - a.remainder || a.tieBreak - b.tieBreak);
    for (let cursor = 0; remaining > 0; cursor = (cursor + 1) % priority.length) {
      const subjectIndex = priority[cursor].subjectIndex;
      if (presentCounts[subjectIndex] >= dates.length) continue;
      presentCounts[subjectIndex]++;
      remaining--;
    }
    presentCountsByStudent.push(presentCounts);
    for (let subjectIndex = 0; subjectIndex < subjectDocs.length; subjectIndex++) {
      const absentCount = dates.length - presentCounts[subjectIndex];
      const indexes = [];
      if (absentCount > 0) indexes.push(18);
      for (let index = 0; index < absentCount - 1; index++) indexes.push(Math.floor((index + 0.5) * 18 / (absentCount - 1)));
      absenceIndexes.set(`${studentIndex}:${subjectIndex}`, new Set(indexes));
    }
  }

  for (const { session, subject, spec, subjectIndex, sessionIndex } of sessionDocs) {
    for (let studentIndex = 0; studentIndex < students.length; studentIndex++) {
      const absent = absenceIndexes.get(`${studentIndex}:${subjectIndex}`).has(sessionIndex);
      const student = studentUsers[studentIndex];
      const status = absent ? 'absent' : 'present';
      const existing = existingAttendanceByKey.get(`${session._id}:${student._id}`);
      if (existing && String(existing.subject) === String(subject._id) && String(existing.markedBy) === String(facultyUsers[spec.faculty]._id) && existing.status === status) continue;
      attendanceOps.push({
        updateOne: {
          filter: { session: session._id, student: student._id },
          update: { $set: { session: session._id, subject: subject._id, student: student._id, status, markedBy: facultyUsers[spec.faculty]._id } },
          upsert: true,
        },
      });
    }
  }
  if (attendanceOps.length) {
    const attendanceResult = await Attendance.bulkWrite(attendanceOps, { ordered: false });
    counts.attendanceInserted = attendanceResult.upsertedCount;
    counts.attendanceUpdated = attendanceResult.modifiedCount;
  }

  for (let studentIndex = 0; studentIndex < students.length; studentIndex++) {
    const spec = students[studentIndex];
    const student = studentUsers[studentIndex];
    let improvingSubject = null;
    for (let subjectIndex = 0; subjectIndex < subjectDocs.length; subjectIndex++) {
      const subject = subjectDocs[subjectIndex];
      const absences = absenceIndexes.get(`${studentIndex}:${subjectIndex}`);
      const attended = dates.length - absences.size;
      const percentage = Math.round(attended / dates.length * 1000) / 10;
      const needed = subject.threshold >= 100 ? (attended === dates.length ? 0 : null) : Math.max(0, Math.ceil((subject.threshold * dates.length - 100 * attended) / (100 - subject.threshold)));
      const notifications = [];
      if (percentage < subject.threshold) {
        const guidance = needed === null ? 'A 100% threshold cannot be recovered after an absence.' : `Attend the next ${needed} classes to reach the ${subject.threshold}% requirement.`;
        notifications.push({ title: 'Attendance shortage', type: 'warning', message: `${subject.name}: ${percentage}% attendance (${subject.threshold}% required). ${guidance}` });
      } else if (percentage < subject.threshold + 5) {
        notifications.push({ title: 'Attendance approaching minimum', type: 'warning', message: `${subject.name}: you are at ${percentage}%, close to the ${subject.threshold}% minimum. Keep attending upcoming classes.` });
      }
      const recentWindow = [20, 21, 22, 23, 24];
      const previousWindow = [15, 16, 17, 18, 19];
      if (!improvingSubject && recentWindow.every(index => !absences.has(index)) && previousWindow.some(index => absences.has(index))) improvingSubject = subject.name;
      for (const item of notifications) {
        const existing = await Notification.findOne({ user: student._id, title: item.title, message: item.message });
        if (!existing) { await Notification.create({ user: student._id, ...item }); counts.notificationsCreated++; }
        else if (existing.type !== item.type) { existing.type = item.type; await existing.save(); counts.notificationsUpdated++; }
        else counts.notificationsUnchanged++;
      }
    }
    if (improvingSubject) {
      const title = 'Attendance is improving';
      const message = `Your recent attendance in ${improvingSubject} improved: all of the latest five classes are marked present.`;
      const existing = await Notification.findOne({ user: student._id, title, message });
      if (!existing) { await Notification.create({ user: student._id, title, message, type: 'success' }); counts.notificationsCreated++; }
      else counts.notificationsUnchanged++;
    }
    const updateTitle = 'Semester attendance update';
    const updateMessage = `Your demo semester record currently includes ${subjectDocs.length} subjects and ${subjectDocs.length * dates.length} class sessions.`;
    const updateExisting = await Notification.findOne({ user: student._id, title: updateTitle, message: updateMessage });
    if (!updateExisting) { await Notification.create({ user: student._id, title: updateTitle, message: updateMessage, type: 'info' }); counts.notificationsCreated++; }
    else counts.notificationsUnchanged++;
  }

  for (const user of [...facultyUsers, ...studentUsers]) {
    const role = user.role;
    const key = `account:${user.email}`;
    const action = role === 'student' ? 'account.created' : 'account.created';
    const result = await upsertActivity(key, admin._id, action, 'user', { name: user.name, role }, user.createdAt || new Date());
    counts[`activities${result[0].toUpperCase()}${result.slice(1)}`]++;
  }
  for (const subject of subjectDocs) {
    const result = await upsertActivity(`subject:${subject.code}`, admin._id, 'subject.created', 'subject', { subject: subject.code }, subject.createdAt || new Date());
    counts[`activities${result[0].toUpperCase()}${result.slice(1)}`]++;
  }
  for (const item of sessionDocs) {
    const key = `attendance:${item.spec.code}:${item.session.date.toISOString().slice(0, 10)}:${item.session.title}`;
    const result = await upsertActivity(key, item.session.faculty, 'attendance.recorded', 'session', { subject: item.spec.code, count: studentUsers.length, sessionId: String(item.session._id) }, item.session.date);
    counts[`activities${result[0].toUpperCase()}${result.slice(1)}`]++;
  }

  credentials.roles = {
    admin: { email: admin.email, passwordSource: 'Existing server/.env ADMIN_PASSWORD; account was not changed.' },
    faculty: faculty.map(user => ({ name: user.name, email: user.email })),
    student: students.map(user => ({ name: user.name, email: user.email, targetAttendance: `${user.target}%` })),
    sharedDemoPassword: 'The generated password above is used for all seeded faculty and student accounts.',
  };
  await fs.writeFile(credentialsPath, `${JSON.stringify(credentials, null, 2)}\n`, { mode: 0o600 });

  const actualTargets = [];
  for (let index = 0; index < students.length; index++) {
    const present = presentCountsByStudent[index].reduce((sum, count) => sum + count, 0);
    actualTargets.push(`${students[index].name}: ${(present / (dates.length * subjectDocs.length) * 100).toFixed(1)}%`);
  }
  console.log('Seed record totals:', JSON.stringify(counts, null, 2));
  console.log('Calculated demo attendance from attendance records:');
  for (const target of actualTargets) console.log(`  ${target}`);
  console.log(`Demo login list saved to ${path.relative(process.cwd(), credentialsPath)} (ignored by git).`);
}

seed().catch(error => {
  console.error(`Demo seed failed: ${error.message}`);
  process.exitCode = 1;
}).finally(async () => {
  if (mongoose.connection.readyState) await mongoose.disconnect();
});
