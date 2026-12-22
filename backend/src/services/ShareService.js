const { requireProject, assertManager } = require('../domain/projectAccess');
const { NotFoundError } = require('../domain/errors');
const { shareExpiresAt, isShareActive, toPublicSnapshot } = require('../domain/shareLinks');
const { generateShareToken, hashShareToken } = require('../security/shareToken');

/**
 * v2 — share links (manager creates a revocable, 7-day, read-only public view of a project).
 * The raw token is shown once at creation; only its hash is stored and looked up.
 */
class ShareService {
  constructor({ shareRepository, projectRepository, taskRepository, clock }) {
    this.shareRepository = shareRepository;
    this.projectRepository = projectRepository;
    this.taskRepository = taskRepository;
    this.clock = clock;
  }

  /**
   * requires: user is the logged-in manager of the project
   * effects:  stores the hash of a fresh token with a 7-day expiry and returns the link (raw token once)
   * throws:   404 unknown project · 403 not this project's manager
   * modifies: shares collection
   */
  async create(user, projectId) {
    const project = await requireProject(this.projectRepository, projectId);
    assertManager(project, user);
    const now = this.clock.now();
    const token = generateShareToken();
    const share = await this.shareRepository.create({
      projectId: project.id,
      tokenHash: hashShareToken(token),
      createdBy: user.id,
      createdAt: now,
      expiresAt: shareExpiresAt(now),
      revokedAt: null,
    });
    return { ...this.#metadata(share), token, path: `/s/${token}` };
  }

  /**
   * requires: user is the logged-in manager of the project
   * effects:  returns the project's share links (metadata only, newest first)
   * throws:   404 unknown project · 403 not this project's manager
   * modifies: nothing
   */
  async list(user, projectId) {
    const project = await requireProject(this.projectRepository, projectId);
    assertManager(project, user);
    const shares = await this.shareRepository.findByProject(projectId);
    return shares.map((share) => this.#metadata(share));
  }

  /**
   * requires: user is the logged-in manager of the share's project
   * effects:  marks the link revoked (idempotent) and returns its metadata
   * throws:   404 unknown share · 403 not this project's manager
   * modifies: the share link's revokedAt
   */
  async revoke(user, shareId) {
    const share = await this.shareRepository.findById(shareId);
    if (!share) throw new NotFoundError('Share link not found');
    const project = await requireProject(this.projectRepository, share.projectId);
    assertManager(project, user);
    if (share.revokedAt) return this.#metadata(share);
    const updated = await this.shareRepository.revoke(share.id, this.clock.now());
    return this.#metadata(updated);
  }

  /**
   * PUBLIC (no login): resolve a raw token to the read-only snapshot.
   * requires: token is the raw token from the URL
   * effects:  returns the project snapshot and expiry for an active link
   * throws:   404 when the token is unknown, revoked, expired or its project is gone
   * modifies: nothing
   */
  async view(token) {
    const share = typeof token === 'string' && token.length > 0
      ? await this.shareRepository.findByTokenHash(hashShareToken(token))
      : null;
    if (!share || !isShareActive(share, this.clock.now())) throw new NotFoundError('Share link not found or expired');

    const project = await this.projectRepository.findById(share.projectId);
    if (!project) throw new NotFoundError('Share link not found or expired');
    const tasks = await this.taskRepository.findByProject(project.id);
    return { ...toPublicSnapshot(project, tasks), expiresAt: share.expiresAt };
  }

  // Never includes tokenHash (or the raw token) — only safe metadata for the manager's UI.
  #metadata(share) {
    return {
      id: share.id,
      projectId: share.projectId,
      createdAt: share.createdAt,
      expiresAt: share.expiresAt,
      revokedAt: share.revokedAt ?? null,
      active: isShareActive(share, this.clock.now()),
    };
  }
}

module.exports = { ShareService };
