const mongoose = require('mongoose');
const { User, Project, Task, Comment, Notification, Activity, ShareLink } = require('./models');

/*
 * REPOSITORY pattern (data access layer, Figure 1).
 * Services only call these methods (create, findById, …) and never use Mongoose directly,
 * so the tests can swap in in-memory repositories with the same methods.
 * The queries are DECLARATIVE: we say WHAT we want ({ projectId }), MongoDB decides HOW.
 */

// Turns a Mongoose document into the plain object the services work with ({ id, ...fields }).
const toEntity = (doc) => {
  if (!doc) return null;
  const { _id, __v, ...rest } = doc;
  return { id: String(_id), ...rest };
};
const toEntities = (docs) => docs.map(toEntity);
// Tasks saved before v2 have no completedAt / blockedBy fields; expose the same shape for every task.
const toTask = (doc) => {
  const task = toEntity(doc);
  return task ? { ...task, completedAt: task.completedAt ?? null, blockedBy: task.blockedBy ?? [] } : null;
};
const toTasks = (docs) => docs.map(toTask);
const validId = (id) => mongoose.isValidObjectId(id);

class MongoUserRepository {
  async create(data) { return toEntity((await User.create(data)).toObject()); }
  async findById(id) { return validId(id) ? toEntity(await User.findById(id).lean()) : null; }
  async findByEmail(email) { return toEntity(await User.findOne({ email }).lean()); }
}

class MongoProjectRepository {
  async create(data) { return toEntity((await Project.create(data)).toObject()); }
  async findById(id) { return validId(id) ? toEntity(await Project.findById(id).lean()) : null; }
  async findByManager(managerId) { return toEntities(await Project.find({ managerId }).lean()); }
  async findByMember(userId) { return toEntities(await Project.find({ 'members.id': userId }).lean()); }
}

class MongoTaskRepository {
  async create(data) { return toTask((await Task.create(data)).toObject()); }
  async findById(id) { return validId(id) ? toTask(await Task.findById(id).lean()) : null; }
  async findByProject(projectId) {
    return toTasks(await Task.find({ projectId }).sort({ createdAt: 1, _id: 1 }).lean());
  }
  async update(id, changes) {
    if (!validId(id)) return null;
    return toTask(await Task.findByIdAndUpdate(id, changes, { new: true, runValidators: true }).lean());
  }
  async delete(id) { if (validId(id)) await Task.findByIdAndDelete(id); }
  async findDueRecurring(now) {
    const query = { recurrence: { $ne: 'none' }, nextCopyCreated: false, dueDate: { $lte: now } };
    return toTasks(await Task.find(query).lean());
  }
}

class MongoCommentRepository {
  async create(data) { return toEntity((await Comment.create(data)).toObject()); }
  async findByTask(taskId) {
    return toEntities(await Comment.find({ taskId }).sort({ createdAt: 1, _id: 1 }).lean());
  }
}

class MongoNotificationRepository {
  async create(data) { return toEntity((await Notification.create(data)).toObject()); }
  async findById(id) { return validId(id) ? toEntity(await Notification.findById(id).lean()) : null; }
  async findByUser(userId) {
    return toEntities(await Notification.find({ userId }).sort({ createdAt: -1, _id: -1 }).lean());
  }
  async markRead(id) {
    return toEntity(await Notification.findByIdAndUpdate(id, { isRead: true }, { new: true }).lean());
  }
}

class MongoActivityRepository {
  async create(data) { return toEntity((await Activity.create(data)).toObject()); }
  async findByTask(taskId) {
    return toEntities(await Activity.find({ taskId }).sort({ createdAt: 1, _id: 1 }).lean());
  }
}

class MongoShareRepository {
  async create(data) { return toEntity((await ShareLink.create(data)).toObject()); }
  async findById(id) { return validId(id) ? toEntity(await ShareLink.findById(id).lean()) : null; }
  async findByTokenHash(tokenHash) { return toEntity(await ShareLink.findOne({ tokenHash }).lean()); }
  async findByProject(projectId) {
    return toEntities(await ShareLink.find({ projectId }).sort({ createdAt: -1, _id: -1 }).lean());
  }
  async revoke(id, at) {
    if (!validId(id)) return null;
    return toEntity(await ShareLink.findByIdAndUpdate(id, { revokedAt: at }, { new: true }).lean());
  }
}

/**
 * requires: a MongoDB connection is open (Database.getInstance().connect)
 * effects:  returns the repositories the services need
 * modifies: nothing
 */
function createMongoRepositories() {
  return {
    userRepository: new MongoUserRepository(),
    projectRepository: new MongoProjectRepository(),
    taskRepository: new MongoTaskRepository(),
    commentRepository: new MongoCommentRepository(),
    notificationRepository: new MongoNotificationRepository(),
    activityRepository: new MongoActivityRepository(),
    shareRepository: new MongoShareRepository(),
  };
}

module.exports = { createMongoRepositories };
