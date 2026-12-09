const { requireProject, findMember, assertCanAccess, assertManager } = require('../../src/domain/projectAccess');

// Omar, Phase 1 — the access rules every service uses (tested with plain objects, no database).
const project = { id: 'p1', managerId: 'm1', members: [{ id: 'a1', name: 'Alice' }] };
const manager = { id: 'm1' };
const member = { id: 'a1' };
const outsider = { id: 'x9' };

describe('project access rules', () => {
  test('requireProject returns the project, or throws 404', async () => {
    const repo = { findById: async (id) => (id === 'p1' ? project : null) };
    await expect(requireProject(repo, 'p1')).resolves.toBe(project);
    await expect(requireProject(repo, 'nope')).rejects.toMatchObject({ status: 404 });
  });

  test('findMember finds a member by id', () => {
    expect(findMember(project, 'a1')).toEqual({ id: 'a1', name: 'Alice' });
    expect(findMember(project, 'x9')).toBeUndefined();
  });

  test('assertCanAccess: manager and members pass, an outsider gets 403', () => {
    expect(() => assertCanAccess(project, manager)).not.toThrow();
    expect(() => assertCanAccess(project, member)).not.toThrow();
    expect(() => assertCanAccess(project, outsider)).toThrow(expect.objectContaining({ status: 403 }));
  });

  test('assertManager: only the project manager passes (NFR1)', () => {
    expect(() => assertManager(project, manager)).not.toThrow();
    expect(() => assertManager(project, member)).toThrow(expect.objectContaining({ status: 403 }));
  });
});
