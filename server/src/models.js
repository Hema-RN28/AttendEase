import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const userSchema = new Schema({
  name: { type: String, required: true, trim: true }, email: { type: String, required: true, lowercase: true, unique: true, trim: true },
  password: { type: String, required: true, select: false }, role: { type: String, enum: ['admin', 'faculty', 'student'], default: 'student', required: true },
  studentId: { type: String, trim: true, uppercase: true }, facultyId: String,
  department: { type: String, trim: true, default: 'Computer Science' }, semester: { type: Number, min: 1, max: 8, default: 1 },
  subjects: [{ type: Schema.Types.ObjectId, ref: 'Subject' }], active: { type: Boolean, default: true }
}, { timestamps: true });
const subjectSchema = new Schema({
  name: { type: String, required: true, trim: true }, code: { type: String, required: true, uppercase: true, unique: true },
  description: { type: String, trim: true, maxlength: 500 }, active: { type: Boolean, default: true },
  department: { type: String, trim: true, default: 'Computer Science' }, semester: { type: Number, min: 1, max: 8, default: 1 },
  faculty: { type: Schema.Types.ObjectId, ref: 'User' }, students: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  threshold: { type: Number, min: 0, max: 100, default: 75 }, schedule: { day: String, time: String, room: String }
}, { timestamps: true });
const semesterSchema = new Schema({
  number: { type: Number, required: true, min: 1, max: 8, unique: true },
  title: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 300 },
  active: { type: Boolean, default: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
const sessionSchema = new Schema({
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: true }, date: { type: Date, required: true },
  title: { type: String, trim: true, default: 'Class session' }, faculty: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  // Snapshot the teaching semester so later profile/subject changes don't rewrite history.
  semester: { type: Number, min: 1, max: 8 }
}, { timestamps: true });
const attendanceSchema = new Schema({
  session: { type: Schema.Types.ObjectId, ref: 'Session', required: true }, subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true }, status: { type: String, enum: ['present', 'absent', 'leave'], required: true },
  markedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }, note: String,
  semester: { type: Number, min: 1, max: 8 }
}, { timestamps: true });
attendanceSchema.index({ session: 1, student: 1 }, { unique: true });
const notificationSchema = new Schema({ user: { type: Schema.Types.ObjectId, ref: 'User', required: true }, title: String, message: String, type: { type: String, default: 'info' }, readAt: Date }, { timestamps: true });
const activitySchema = new Schema({ actor: { type: Schema.Types.ObjectId, ref: 'User' }, action: String, target: String, details: Schema.Types.Mixed }, { timestamps: true });
const webhookSchema = new Schema({ owner: { type: Schema.Types.ObjectId, ref: 'User', required: true }, url: { type: String, required: true }, events: [String], secret: { type: String, required: true }, active: { type: Boolean, default: true } }, { timestamps: true });
const credentialSchema = new Schema({ provider: { type: String, enum: ['gemini'], unique: true, required: true }, ciphertext: { type: String, required: true }, iv: { type: String, required: true }, authTag: { type: String, required: true }, updatedBy: { type: Schema.Types.ObjectId, ref: 'User' } }, { timestamps: true });

export const User = model('User', userSchema);
export const Subject = model('Subject', subjectSchema);
export const Semester = model('Semester', semesterSchema);
export const Session = model('Session', sessionSchema);
export const Attendance = model('Attendance', attendanceSchema);
export const Notification = model('Notification', notificationSchema);
export const Activity = model('Activity', activitySchema);
export const Webhook = model('Webhook', webhookSchema);
export const ApiCredential = model('ApiCredential', credentialSchema);
