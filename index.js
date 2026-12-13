/**
 * Vercel entry point (https://vercel.com/docs/frameworks/backend/express).
 *
 * Vercel detects this file as an Express app and runs the whole system as one Function:
 *   /api/*  -> the JSON API (Express)
 *   everything else -> the built React app in public/ (served by Vercel's CDN)
 *
 * The app is the same one the local server uses; see backend/src/vercel-app.js for the
 * serverless connection and recurrence-cron handling.
 */
const express = require('express'); // Vercel's Express detector looks for this import in the entry file.
const app = require('./backend/src/vercel-app');

module.exports = app;
