const mongoose = require('mongoose');
const {
  ROLES, STATUS, PRIORITIES, DEFAULT_PRIORITY, RECURRENCES, NO_RECURRENCE, NOTIFICATION_TYPES, ACTIVITY_TYPES,
} = require('../../domain/constants');

const { Schema } = mongoose;
const memberSchema = new Schema({ id: { type: String, required: true }, name: { type: String, required: true } }, { _id: false });
const define = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);

// Ids that point to other documents are stored as strings, so services can compare them directly.
const User = define('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: Object.values(ROLES), required: true },
}));

const Project = define('Project', new Schema({
  name: { type: String, required: true, trim: true },
  managerId: { type: String, required: true, index: true },
  // Members are stored inside the project as { id, name }, so no extra lookup is needed.
  members: {
    type: [memberSchema],
    default: [],
  },
}));

const Task = define('Task', new Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  projectId: { type: String, required: true, index: true },
  assigneeId: { type: String, required: true, index: true },
  assigneeName: { type: String, required: true },
  createdBy: { type: String, required: true },
  status: { type: String, enum: Object.values(STATUS), default: STATUS.TODO },
  completedAt: { type: Date, default: null },
  blockedBy: { type: [String], default: [] },
  priority: { type: String, enum: [...PRIORITIES], default: DEFAULT_PRIORITY },
  dueDate: { type: Date, required: true },
  recurrence: { type: String, enum: [...RECURRENCES], default: NO_RECURRENCE },
  nextCopyCreated: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
}));

// NFR3: the index on taskId keeps "load the comments of one task" fast.
const Comment = define('Comment', new Schema({
  taskId: { type: String, required: true, index: true },
  authorId: { type: String, required: true },
  authorName: { type: String, required: true },
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
}));

const Notification = define('Notification', new Schema({
  userId: { type: String, required: true, index: true },
  taskId: { type: String },
  type: { type: String, enum: Object.values(NOTIFICATION_TYPES), required: true },
  message: { type: String, required: true },
  isRead: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
}));

// NFR3: the taskId index keeps "load the history of one task" fast.
const Activity = define('Activity', new Schema({
  taskId: { type: String, required: true, index: true },
  projectId: { type: String, required: true, index: true },
  actorId: { type: String, default: null },
  actorName: { type: String, required: true },
  type: { type: String, enum: Object.values(ACTIVITY_TYPES), required: true },
  summary: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
}));

// v2 share links: only the token hash is stored (unique index), never the raw token.
const ShareLink = define('ShareLink', new Schema({
  projectId: { type: String, required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  createdBy: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
}));

module.exports = { User, Project, Task, Comment, Notification, Activity, ShareLink };
