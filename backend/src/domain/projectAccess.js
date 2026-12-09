const { ForbiddenError, NotFoundError } = require('./errors');

/*
 * Project access rules, written once and used by every service (DRY).
 */

/**
 * requires: projectRepository has findById
 * effects:  returns the project
 * throws:   NotFoundError (404) if it does not exist
 * modifies: nothing
 */
async function requireProject(projectRepository, projectId) {
  const project = await projectRepository.findById(projectId);
  if (!project) throw new NotFoundError('Project not found');
  return project;
}

/**
 * requires: project.members is an array of { id, name }
 * effects:  returns the member with that id, or undefined
 * modifies: nothing (pure)
 */
const findMember = (project, userId) => project.members.find((member) => member.id === userId);

const isManagerOf = (project, user) => project.managerId === user.id;

/**
 * The manager or any member of the project may see its tasks and comments.
 * requires: project has managerId and members; user has id
 * effects:  returns normally for the manager or a member (guard clause: return early)
 * throws:   ForbiddenError (403) for anyone else
 * modifies: nothing
 */
function assertCanAccess(project, user) {
  if (isManagerOf(project, user) || findMember(project, user.id)) return;
  throw new ForbiddenError('You are not part of this project');
}

/**
 * NFR1: only the manager of THIS project may manage its tasks.
 * requires: project has managerId; user has id
 * effects:  returns normally for the project's manager
 * throws:   ForbiddenError (403) for anyone else
 * modifies: nothing
 */
function assertManager(project, user) {
  if (!isManagerOf(project, user)) throw new ForbiddenError('Only the project manager can do this');
}

module.exports = { requireProject, findMember, assertCanAccess, assertManager };
