const mongoose = require('mongoose');

/*
 * SINGLETON pattern (Lab 5, creational).
 * The whole app must share ONE MongoDB connection. Database.getInstance() always returns
 * the same object, so the server and the seed script never open competing connections.
 *
 * As in the lab: a static field keeps the single instance, the constructor cannot be used
 * from outside (JavaScript has no private constructors, so a private token guards it),
 * and a public static method gives access to the instance.
 */

const CONSTRUCTOR_TOKEN = Symbol('Database.constructor');

class Database {
  static #instance = null;

  constructor(token) {
    if (token !== CONSTRUCTOR_TOKEN) throw new Error('Use Database.getInstance() instead of new Database()');
    this.connection = null;
  }

  /**
   * requires: nothing
   * effects:  returns the one shared Database object (creates it on the first call)
   * modifies: the static instance, on the first call only
   */
  static getInstance() {
    if (!Database.#instance) Database.#instance = new Database(CONSTRUCTOR_TOKEN);
    return Database.#instance;
  }

  /**
   * requires: uri is a MongoDB connection string
   * effects:  connects once; later calls reuse the open connection
   * modifies: the shared mongoose connection
   */
  async connect(uri) {
    if (!this.connection) this.connection = await mongoose.connect(uri);
    return this.connection;
  }

  /**
   * requires: nothing
   * effects:  closes the connection if one is open
   * modifies: the shared mongoose connection
   */
  async disconnect() {
    if (!this.connection) return;
    await mongoose.disconnect();
    this.connection = null;
  }
}

module.exports = { Database };
