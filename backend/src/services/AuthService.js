const { UnauthorizedError } = require('../domain/errors');

/** Login: tells the system WHO is calling, so the role check (NFR1) knows what they may do. */
class AuthService {
  constructor({ userRepository, passwordHasher, tokenService }) {
    this.userRepository = userRepository;
    this.passwordHasher = passwordHasher;
    this.tokenService = tokenService;
  }

  /**
   * requires: credentials = { email, password } (either may be missing)
   * effects:  returns { token, user: { id, name, email, role } } — never the password hash
   * throws:   UnauthorizedError (401) for an unknown email OR a wrong password (same message for both,
   *           so nobody can find out which emails exist)
   * modifies: nothing
   */
  async login({ email, password }) {
    const user = await this.userRepository.findByEmail(String(email ?? '').trim().toLowerCase());
    const valid = user && (await this.passwordHasher.compare(String(password ?? ''), user.passwordHash));
    if (!valid) throw new UnauthorizedError('Wrong email or password');

    const { id, name, role } = user;
    return { token: this.tokenService.sign(user), user: { id, name, email: user.email, role } };
  }
}

module.exports = { AuthService };
